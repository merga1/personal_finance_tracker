// Multi-worker load balancing launcher using Node.js cluster module.
// Background cron jobs run on only ONE elected worker (ENABLE_BACKGROUND_JOBS=true)
// to prevent duplicate budget alerts, reminders, and summary notifications.

const cluster = require('cluster');
const os = require('os');
const config = require('./config/appConfig');

const numWorkers = config.cluster.workers > 0 ? config.cluster.workers : Math.max(1, os.cpus().length);

if (cluster.isPrimary) {
  console.log(`[cluster-primary] Starting ${numWorkers} worker(s) on port ${config.port}...`);

  let jobsWorkerId = null;

  const spawnWorker = (enableJobs) => {
    const worker = cluster.fork({
      ENABLE_BACKGROUND_JOBS: enableJobs ? 'true' : 'false',
    });
    if (enableJobs) jobsWorkerId = worker.id;
    return worker;
  };

  for (let i = 0; i < numWorkers; i++) {
    spawnWorker(i === 0);
  }

  cluster.on('exit', (worker, code, signal) => {
    console.warn(`[cluster-primary] Worker ${worker.process.pid} exited (code=${code}, signal=${signal}). Restarting...`);
    const wasJobsWorker = worker.id === jobsWorkerId;
    spawnWorker(wasJobsWorker);
  });

  const stopAll = () => {
    for (const id of Object.keys(cluster.workers)) {
      cluster.workers[id].process.kill('SIGTERM');
    }
  };
  process.once('SIGTERM', stopAll);
  process.once('SIGINT', stopAll);
} else {
  const { start } = require('./server');
  start();
}
