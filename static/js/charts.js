document.addEventListener('DOMContentLoaded', () => {
    const pad = (value) => String(value).padStart(2, '0');
    const toLocalDateKey = (value = new Date()) => {
        const date = value instanceof Date ? value : new Date(value);
        return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    };

    // Canvas elements
    const pieCtx = document.getElementById('taskPieChart');
    const barCtx = document.getElementById('consistencyChart');

    if (!pieCtx || !barCtx) return;

    // Initialize charts with empty data
    Chart.defaults.color = '#a78bfa';
    Chart.defaults.font.family = "'Inter', sans-serif";

    let taskPieChart = new Chart(pieCtx, {
        type: 'pie',
        data: {
            labels: ['Daily', 'Weekly', 'Monthly'],
            datasets: [{
                data: [0, 0, 0],
                backgroundColor: [
                    '#7C3AED', // Primary accent
                    '#f97316', // Orange
                    '#22c55e'  // Green
                ],
                borderWidth: 1,
                borderColor: '#1a1a2e' // bg-card
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                title: {
                    display: true,
                    text: 'Task Distribution by Type'
                },
                legend: {
                    position: 'bottom'
                }
            }
        }
    });

    let consistencyChart = new Chart(barCtx, {
        type: 'bar',
        data: {
            labels: [],
            datasets: [{
                label: 'Tasks Completed',
                data: [],
                backgroundColor: '#7C3AED',
                borderRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                title: {
                    display: true,
                    text: 'Consistency (Last 7 Days)'
                },
                legend: {
                    display: false
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        stepSize: 1
                    },
                    grid: {
                        color: 'rgba(255, 255, 255, 0.05)'
                    }
                },
                x: {
                    grid: {
                        display: false
                    }
                }
            }
        }
    });

    // Function to render charts from fetched tasks
    async function updateCharts(taskList = null) {
        try {
            const tasks = Array.isArray(taskList)
                ? taskList
                : await fetch('api.php/tasks').then(res => res.json());

            // 1. Update Pie Chart (Total Tasks per type)
            let dailyCount = 0;
            let weeklyCount = 0;
            let monthlyCount = 0;

            tasks.forEach(t => {
                // If you only want active tasks, skip deleted
                if (t.status === 'deleted') return;
                
                if (t.list_type === 'daily') dailyCount++;
                else if (t.list_type === 'weekly') weeklyCount++;
                else if (t.list_type === 'monthly') monthlyCount++;
            });

            taskPieChart.data.datasets[0].data = [dailyCount, weeklyCount, monthlyCount];
            taskPieChart.update();

            // 2. Update Consistency Chart (Completed tasks over last 7 days)
            // Generate last 7 days labels
            const labels = [];
            const counts = [0, 0, 0, 0, 0, 0, 0];
            const today = new Date();
            
            for (let i = 6; i >= 0; i--) {
                const d = new Date(today);
                d.setDate(d.getDate() - i);
                labels.push(d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
            }

            // Map completions to days
            tasks.forEach(t => {
                if (t.status === 'completed' && t.completed_at) {
                    const completedDate = new Date(t.completed_at);
                    
                    // Check if it falls within the last 7 days
                    for (let i = 0; i < 7; i++) {
                        const d = new Date(today);
                        d.setDate(d.getDate() - (6 - i)); // 0 index corresponds to 6 days ago
                        
                        if (toLocalDateKey(completedDate) === toLocalDateKey(d)) {
                            counts[i]++;
                            break;
                        }
                    }
                }
            });

            consistencyChart.data.labels = labels;
            consistencyChart.data.datasets[0].data = counts;
            consistencyChart.update();

        } catch (e) {
            console.error("Failed to load chart data:", e);
        }
    }

    // Update charts whenever the Activity view is activated
    const activityNavItem = document.querySelector('.nav-item[data-view="activity"]');
    if (activityNavItem) {
        activityNavItem.addEventListener('click', updateCharts);
    }
    
    // Make it globally accessible to refresh on task completion
    window.updateCharts = updateCharts;

    // Initial load
    updateCharts();
});
