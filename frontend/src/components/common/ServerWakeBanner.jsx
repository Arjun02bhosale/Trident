import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Server } from 'lucide-react';
import { pingHealth } from '@/api/client';

/**
 * Render's free tier sleeps after inactivity, so the first request can take up to a minute.
 * This banner appears when any API call is slow and disappears once the server answers.
 */
export function ServerWakeBanner() {
  const [slow, setSlow] = useState(false);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    // Warm the server as soon as the app loads.
    let done = false;
    const timer = setTimeout(() => !done && setSlow(true), 3500);
    pingHealth()
      .catch(() => {})
      .finally(() => {
        done = true;
        clearTimeout(timer);
        setSlow(false);
      });

    const onSlow = () => setSlow(true);
    const onReady = () => setSlow(false);
    window.addEventListener('server:slow', onSlow);
    window.addEventListener('server:ready', onReady);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('server:slow', onSlow);
      window.removeEventListener('server:ready', onReady);
    };
  }, []);

  useEffect(() => {
    if (!slow) {
      setSeconds(0);
      return undefined;
    }
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [slow]);

  return (
    <AnimatePresence>
      {slow && (
        <motion.div
          role="status"
          aria-live="polite"
          initial={{ y: -80, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -80, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 380, damping: 32 }}
          className="fixed inset-x-0 top-3 z-[100] mx-auto flex w-[calc(100%-2rem)] max-w-md items-center gap-3 rounded-2xl bg-primary px-4 py-3 text-primary-foreground shadow-lift"
        >
          <span className="relative flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary-foreground/10">
            <Server className="size-4" />
            <span className="absolute -right-0.5 -top-0.5 flex size-2.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-amber-400 opacity-75" />
              <span className="relative inline-flex size-2.5 rounded-full bg-amber-400" />
            </span>
          </span>
          <div className="min-w-0 text-sm">
            <p className="font-semibold">Waking up the server…</p>
            <p className="text-primary-foreground/70">
              It sleeps when idle, so the first load can take up to a minute.
              {seconds > 0 && <span className="tabular-nums"> {seconds}s</span>}
            </p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
