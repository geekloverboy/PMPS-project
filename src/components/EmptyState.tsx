import { memo, forwardRef } from 'react';
import { LucideIcon } from 'lucide-react';
import { motion } from 'framer-motion';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: string;
}

export const EmptyState = memo(forwardRef<HTMLDivElement, EmptyStateProps>(function EmptyState(
  { icon: Icon, title, description, action },
  ref
) {
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center justify-center py-10 text-center px-4"
    >
      <div className="h-12 w-12 rounded-xl bg-muted/60 flex items-center justify-center mb-3">
        <Icon className="h-6 w-6 text-muted-foreground/40" />
      </div>
      <p className="text-sm font-medium text-foreground/80 mb-1">{title}</p>
      <p className="text-xs text-muted-foreground max-w-[240px] leading-relaxed">{description}</p>
      {action && (
        <p className="text-xs text-primary font-medium mt-3">{action}</p>
      )}
    </motion.div>
  );
}));
