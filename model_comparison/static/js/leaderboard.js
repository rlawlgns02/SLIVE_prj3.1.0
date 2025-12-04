/**
 * 리더보드 스크립트
 * 모델 학습 및 성능 비교 시각화
 */

class LeaderboardManager {
    constructor() {
        // DOM 요소
        this.modelSelect = document.getElementById('modelSelect');
        this.epochsInput = document.getElementById('epochsInput');
        this.batchSizeInput = document.getElementById('batchSizeInput');
        this.learningRateInput = document.getElementById('learningRateInput');
        this.trainBtn = document.getElementById('trainBtn');

        this.trainingProgress = document.getElementById('trainingProgress');
        this.trainingStatus = document.getElementById('trainingStatus');
        this.trainingPercent = document.getElementById('trainingPercent');
        this.trainingProgressBar = document.getElementById('trainingProgressBar');

        this.leaderboardBody = document.getElementById('leaderboardBody');
        this.refreshLeaderboardBtn = document.getElementById('refreshLeaderboard');
        this.clearLeaderboardBtn = document.getElementById('clearLeaderboard');

        this.sortBySelect = document.getElementById('sortBy');
        this.sortOrderSelect = document.getElementById('sortOrder');

        // 차트
        this.accuracyChart = null;
        this.trainTimeChart = null;
        this.inferenceChart = null;

        this.init();
    }

    async init() {
        // 이벤트 리스너
        this.trainBtn.addEventListener('click', () => this.startTraining());
        this.refreshLeaderboardBtn.addEventListener('click', () => this.loadLeaderboard());
        this.clearLeaderboardBtn.addEventListener('click', () => this.clearLeaderboard());
        this.sortBySelect.addEventListener('change', () => this.loadLeaderboard());
        this.sortOrderSelect.addEventListener('change', () => this.loadLeaderboard());

        // 초기 로드
        await this.loadModels();
        await this.loadLeaderboard();
        this.initCharts();
    }

    async loadModels() {
        try {
            const response = await fetch('/api/models/list');
            const result = await response.json();

            if (result.success) {
                this.modelSelect.innerHTML = '';
                for (const model of result.models) {
                    const option = document.createElement('option');
                    option.value = model.key;
                    option.textContent = `${model.name} (${this.formatNumber(model.parameters)} params)`;
                    this.modelSelect.appendChild(option);
                }

                // 모델 정보 표시
                this.displayModelsInfo(result.models);
            }

        } catch (error) {
            console.error('모델 목록 로드 실패:', error);
            this.modelSelect.innerHTML = '<option>로드 실패</option>';
        }
    }

    displayModelsInfo(models) {
        const modelsInfoDiv = document.getElementById('modelsInfo');
        let html = '<div class="models-grid">';

        for (const model of models) {
            html += `
                <div class="model-info-card">
                    <h4>${model.name}</h4>
                    <p>파라미터: ${this.formatNumber(model.parameters)}</p>
                    <p class="text-muted">키: ${model.key}</p>
                </div>
            `;
        }

        html += '</div>';
        modelsInfoDiv.innerHTML = html;
    }

    async startTraining() {
        const modelKey = this.modelSelect.value;
        const epochs = parseInt(this.epochsInput.value);
        const batchSize = parseInt(this.batchSizeInput.value);
        const learningRate = parseFloat(this.learningRateInput.value);

        if (!modelKey) {
            alert('모델을 선택하세요.');
            return;
        }

        // UI 비활성화
        this.trainBtn.disabled = true;
        this.trainingProgress.style.display = 'block';
        this.trainingStatus.textContent = '학습 시작 중...';
        this.trainingPercent.textContent = '0%';
        this.trainingProgressBar.style.width = '0%';

        try {
            const response = await fetch('/api/train', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    model: modelKey,
                    epochs: epochs,
                    batch_size: batchSize,
                    learning_rate: learningRate
                })
            });

            const result = await response.json();

            if (result.success) {
                this.trainingStatus.textContent = '학습 완료!';
                this.trainingPercent.textContent = '100%';
                this.trainingProgressBar.style.width = '100%';

                setTimeout(() => {
                    this.trainingProgress.style.display = 'none';
                    alert('학습이 완료되었습니다!');
                    this.loadLeaderboard();
                }, 2000);

            } else {
                alert('학습 실패: ' + result.error);
                this.trainingProgress.style.display = 'none';
            }

        } catch (error) {
            console.error('학습 실패:', error);
            alert('학습 중 오류가 발생했습니다.');
            this.trainingProgress.style.display = 'none';
        } finally {
            this.trainBtn.disabled = false;
        }
    }

    async loadLeaderboard() {
        const sortBy = this.sortBySelect.value;
        const order = this.sortOrderSelect.value;

        try {
            const response = await fetch(`/api/leaderboard?sort_by=${sortBy}&order=${order}`);
            const result = await response.json();

            if (result.success) {
                this.displayLeaderboard(result.results);
                this.updateCharts(result.results);
            }

        } catch (error) {
            console.error('리더보드 로드 실패:', error);
        }
    }

    displayLeaderboard(results) {
        if (results.length === 0) {
            this.leaderboardBody.innerHTML = `
                <tr>
                    <td colspan="15" class="text-center text-muted">학습 결과가 없습니다. 모델을 학습시켜 보세요!</td>
                </tr>
            `;
            return;
        }

        let html = '';
        for (let i = 0; i < results.length; i++) {
            const result = results[i];
            const rank = i + 1;

            // 메달 아이콘
            let rankDisplay = rank;
            if (this.sortBySelect.value.includes('accuracy')) {
                if (rank === 1) rankDisplay = '🥇';
                else if (rank === 2) rankDisplay = '🥈';
                else if (rank === 3) rankDisplay = '🥉';
            }

            html += `
                <tr>
                    <td class="rank">${rankDisplay}</td>
                    <td><strong>${result.model_name}</strong></td>
                    <td>${(result.val_accuracy * 100).toFixed(2)}%</td>
                    <td>${(result.train_accuracy * 100).toFixed(2)}%</td>
                    <td>${this.formatTime(result.train_time)}</td>
                    <td>${this.formatTime(result.avg_epoch_time)}</td>
                    <td>${result.inference_time_ms.toFixed(2)} ms</td>
                    <td>${this.formatNumber(result.num_parameters)}</td>
                    <td>${result.epochs}</td>
                    <td>${result.batch_size}</td>
                    <td>${result.learning_rate}</td>
                    <td>${result.num_samples}</td>
                    <td>${result.num_classes}</td>
                    <td>${this.formatDateTime(result.timestamp)}</td>
                    <td>
                        <button class="btn btn-small btn-danger" onclick="leaderboardManager.deleteEntry(${i})">삭제</button>
                    </td>
                </tr>
            `;
        }

        this.leaderboardBody.innerHTML = html;
    }

    async deleteEntry(index) {
        if (!confirm('이 항목을 삭제하시겠습니까?')) {
            return;
        }

        try {
            const response = await fetch(`/api/leaderboard/delete/${index}`, {
                method: 'DELETE'
            });

            const result = await response.json();

            if (result.success) {
                this.loadLeaderboard();
            } else {
                alert('삭제 실패: ' + result.error);
            }

        } catch (error) {
            console.error('삭제 실패:', error);
            alert('삭제 중 오류가 발생했습니다.');
        }
    }

    async clearLeaderboard() {
        if (!confirm('모든 리더보드 데이터를 삭제하시겠습니까?\n이 작업은 되돌릴 수 없습니다.')) {
            return;
        }

        try {
            const response = await fetch('/api/leaderboard/clear', {
                method: 'POST'
            });

            const result = await response.json();

            if (result.success) {
                alert('리더보드가 초기화되었습니다.');
                this.loadLeaderboard();
            } else {
                alert('초기화 실패: ' + result.error);
            }

        } catch (error) {
            console.error('초기화 실패:', error);
            alert('초기화 중 오류가 발생했습니다.');
        }
    }

    initCharts() {
        // 정확도 차트
        const accCtx = document.getElementById('accuracyChart').getContext('2d');
        this.accuracyChart = new Chart(accCtx, {
            type: 'bar',
            data: {
                labels: [],
                datasets: [
                    {
                        label: '검증 정확도',
                        data: [],
                        backgroundColor: 'rgba(59, 130, 246, 0.8)',
                        borderColor: 'rgba(59, 130, 246, 1)',
                        borderWidth: 2
                    },
                    {
                        label: '학습 정확도',
                        data: [],
                        backgroundColor: 'rgba(16, 185, 129, 0.8)',
                        borderColor: 'rgba(16, 185, 129, 1)',
                        borderWidth: 2
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                scales: {
                    y: {
                        beginAtZero: true,
                        max: 1,
                        ticks: {
                            callback: function(value) {
                                return (value * 100).toFixed(0) + '%';
                            }
                        }
                    }
                },
                plugins: {
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                return context.dataset.label + ': ' + (context.parsed.y * 100).toFixed(2) + '%';
                            }
                        }
                    }
                }
            }
        });

        // 학습 시간 차트
        const timeCtx = document.getElementById('trainTimeChart').getContext('2d');
        this.trainTimeChart = new Chart(timeCtx, {
            type: 'bar',
            data: {
                labels: [],
                datasets: [{
                    label: '학습 시간 (초)',
                    data: [],
                    backgroundColor: 'rgba(245, 158, 11, 0.8)',
                    borderColor: 'rgba(245, 158, 11, 1)',
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                scales: {
                    y: {
                        beginAtZero: true
                    }
                }
            }
        });

        // 추론 속도 차트
        const infCtx = document.getElementById('inferenceChart').getContext('2d');
        this.inferenceChart = new Chart(infCtx, {
            type: 'bar',
            data: {
                labels: [],
                datasets: [{
                    label: '추론 시간 (ms)',
                    data: [],
                    backgroundColor: 'rgba(139, 92, 246, 0.8)',
                    borderColor: 'rgba(139, 92, 246, 1)',
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                scales: {
                    y: {
                        beginAtZero: true
                    }
                }
            }
        });
    }

    updateCharts(results) {
        // 차트가 초기화되지 않았거나 결과가 없으면 리턴
        if (!this.accuracyChart || !this.trainTimeChart || !this.inferenceChart) {
            return;
        }

        if (results.length === 0) {
            // 빈 데이터로 차트 초기화
            this.accuracyChart.data.labels = [];
            this.accuracyChart.data.datasets[0].data = [];
            this.accuracyChart.data.datasets[1].data = [];
            this.accuracyChart.update();

            this.trainTimeChart.data.labels = [];
            this.trainTimeChart.data.datasets[0].data = [];
            this.trainTimeChart.update();

            this.inferenceChart.data.labels = [];
            this.inferenceChart.data.datasets[0].data = [];
            this.inferenceChart.update();
            return;
        }

        // 최근 10개만 표시
        const displayResults = results.slice(0, 10);

        const labels = displayResults.map(r => r.model_name);
        const valAccuracies = displayResults.map(r => r.val_accuracy);
        const trainAccuracies = displayResults.map(r => r.train_accuracy);
        const trainTimes = displayResults.map(r => r.train_time);
        const inferenceTimes = displayResults.map(r => r.inference_time_ms);

        // 정확도 차트 업데이트
        this.accuracyChart.data.labels = labels;
        this.accuracyChart.data.datasets[0].data = valAccuracies;
        this.accuracyChart.data.datasets[1].data = trainAccuracies;
        this.accuracyChart.update();

        // 학습 시간 차트 업데이트
        this.trainTimeChart.data.labels = labels;
        this.trainTimeChart.data.datasets[0].data = trainTimes;
        this.trainTimeChart.update();

        // 추론 속도 차트 업데이트
        this.inferenceChart.data.labels = labels;
        this.inferenceChart.data.datasets[0].data = inferenceTimes;
        this.inferenceChart.update();
    }

    formatNumber(num) {
        if (num >= 1000000) {
            return (num / 1000000).toFixed(2) + 'M';
        } else if (num >= 1000) {
            return (num / 1000).toFixed(2) + 'K';
        }
        return num.toString();
    }

    formatTime(seconds) {
        if (seconds < 60) {
            return seconds.toFixed(2) + 's';
        }
        const minutes = Math.floor(seconds / 60);
        const secs = (seconds % 60).toFixed(0);
        return `${minutes}m ${secs}s`;
    }

    formatDateTime(isoString) {
        const date = new Date(isoString);
        return date.toLocaleString('ko-KR', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
        });
    }
}

// 전역 변수로 저장 (삭제 버튼에서 사용)
let leaderboardManager;

// 초기화
document.addEventListener('DOMContentLoaded', () => {
    leaderboardManager = new LeaderboardManager();
});
