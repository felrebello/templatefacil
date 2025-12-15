export function Logo({ className = 'w-10 h-10' }: { className?: string }) {
  return (
    <img
      src="/Logo/logo%20tf.png"
      alt="Template Fácil"
      className={className}
      draggable={false}
      loading="eager"
      decoding="async"
    />
  );
}
