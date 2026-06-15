import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/Button';

export default function NotFound() {
  const navigate = useNavigate();

  return (
    <div className="relative flex min-h-[70vh] items-center justify-center overflow-hidden px-4">
      {/* ambient gradient */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-50"
        style={{
          background:
            'radial-gradient(60% 50% at 50% 30%, rgba(110,86,207,0.18), transparent 70%)',
        }}
      />
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="relative z-10 text-center"
      >
        <p className="bg-gradient-to-b from-white to-zinc-600 bg-clip-text text-[120px] font-bold leading-none tracking-tighter text-transparent sm:text-[180px]">
          404
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-white">
          This page drifted off-screen.
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm text-zinc-400">
          The frame you were looking for isn't here. Let's get you back to the studio.
        </p>
        <div className="mt-8 flex justify-center">
          <Button size="lg" variant="primary" onClick={() => navigate('/')}>
            Back home
          </Button>
        </div>
      </motion.div>
    </div>
  );
}
