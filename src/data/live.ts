// Live updates. The server only ever says that something changed, and the app then loads it again as usual.
import { server } from './server';

type Listener = () => void;
interface Topic {
  listeners: Set<Listener>;
  stop?: () => void;
  ending?: ReturnType<typeof setTimeout>;
}
const topics = new Map<string, Topic>();

function open(name: string, topic: Topic) {
  const tell = () => topic.listeners.forEach((listener) => listener());
  const channel = server().channel(name, { config: { private: true } });
  channel.on('broadcast', { event: 'change' }, tell).subscribe((status) => {
    // Changes made while it was away aren't repeated, so load once every time it connects.
    if (status === 'SUBSCRIBED') tell();
  });
  return () => void server().removeChannel(channel);
}

/** One connection for each topic, however many screens listen. */
export function listen(name: string, listener: Listener): () => void {
  let topic = topics.get(name);
  if (!topic) topics.set(name, (topic = { listeners: new Set() }));
  const mine = topic;
  clearTimeout(mine.ending);
  mine.listeners.add(listener);
  mine.stop ??= open(name, mine);
  return () => {
    mine.listeners.delete(listener);
    if (mine.listeners.size > 0) return;
    // A moment later, so going from one page to the next doesn't reconnect.
    clearTimeout(mine.ending);
    mine.ending = setTimeout(() => {
      mine.stop?.();
      topics.delete(name);
    }, 1000);
  };
}

/** For logging out. */
export function stopListening() {
  for (const topic of topics.values()) {
    clearTimeout(topic.ending);
    topic.stop?.();
  }
  topics.clear();
}
