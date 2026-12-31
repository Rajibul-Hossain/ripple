export const EASE_APPLE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const REVEAL_VIEWPORT = {
  once: true,
  amount: 0.2,
} as const;

export const fadeUpVariant = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: EASE_APPLE },
  },
};
