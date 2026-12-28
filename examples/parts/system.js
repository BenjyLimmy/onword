// system: a program dies between two of its lines; what it had written down is still there for the next one.
import { ask, film, say, show, system } from 'onword';

export default film(
  'A worker dies half way',
  { colours: { job: 'yellow', works: ['blue', 'RUNNING'], good: ['green', 'DONE'], lost: 'red' } },
  () => {
    const plant = system(
      'every job is written down',
      {
        queue: { icon: 'queue', holds: 2 },
        worker: { icon: 'gear', runs: ['UPDATE jobs…', 'convert(video)', 'queue.delete(job)'] },
        database: { icon: 'database', holds: { jobs: 'WAITING' } },
      },
      { ways: { queue: 'worker', 'UPDATE jobs…': 'jobs' } },
    );
    show(plant);
    say`A job ${() => plant.send('job', ['queue'])}comes into the queue.`;
    say`The worker takes it, ${() => {
      plant.send('job', ['queue', 'worker'], { copy: true });
      plant.at('queue').at(1).set({ state: 'ghost' });
    }}and the queue only hides it.`;
    say`It writes down ${() => plant.run('UPDATE jobs…', 'RUNNING')}that it has begun.`;
    say`Then it converts ${() => plant.run('convert(video)')}the video, and that takes a while.`;
    say`In the middle of it ${() => plant.at('worker').set({ state: 'no' })}the worker dies.`;
    ask`Is the job lost ${() => plant.set({ sub: 'is it lost?', as: 'lost' })}now?`;
    say`No. The queue ${() => {
      plant.at('queue').at(1).set({ state: null });
      plant.set({ sub: null, as: null });
    }}shows it again.`;
    say`A fresh worker ${() => plant.at('worker').reset()}starts, and takes the job ${() => plant.send('job', ['queue', 'worker'])}from the queue.`;
    say`This time the file ${() => {
      plant.add('files', { in: 'database', from: 'convert(video)' });
      plant.run('convert(video)', 'DONE');
    }}is finished.`;
    say`One thing is missing. A job that kills every worker ${() => plant.at('worker').mark()}would come back for ever.`;
    say`So a counter ${() => plant.add('counter', { icon: 'shield', between: ['queue', 'worker'] })}stands between them. It lets a job through ${() => plant.send('next', ['queue', 'counter', 'worker'])}three times, and no more.`;
  },
);
