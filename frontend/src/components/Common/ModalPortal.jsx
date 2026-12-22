import { createPortal } from 'react-dom';

/**
 * Renders modal overlays directly inside document.body so parent elements
 * with CSS backdrop-filter or transform (e.g. .glass-panel, framer-motion)
 * never trap or clip position:fixed modals.
 */
export const ModalPortal = ({ children }) => {
  if (typeof document === 'undefined') return null;
  return createPortal(children, document.body);
};
