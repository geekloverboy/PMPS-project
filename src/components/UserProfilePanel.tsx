import { useState, memo, useMemo } from 'react';
import { UserProfile } from '@/types';
import { User, Ruler, Activity, ChevronDown, Settings2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';

interface UserProfilePanelProps {
  profile: UserProfile;
  onChange: (profile: UserProfile) => void;
}

function NumberField({ label, icon: Icon, value, onChange, min, max, suffix, disabled }: {
  label: string; icon?: React.ElementType; value: number; onChange: (v: number) => void;
  min?: number; max?: number; step?: number; suffix?: string;
  disabled?: boolean;
}) {
  return (
    <div>
      <label className="label-text mb-1 flex items-center gap-1">
        {Icon && <Icon className="h-3 w-3" />}{label}
      </label>
      <div className="relative">
        <input type="number" value={value} min={min} max={max}
          onChange={(e) => onChange(Number(e.target.value))}
          disabled={disabled}
          className="w-full px-3 py-1.5 bg-secondary/50 border border-border rounded-lg text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-60 disabled:cursor-not-allowed" />
        {suffix && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground">{suffix}</span>}
      </div>
    </div>
  );
}

function ProfileSection({ title, defaultOpen = false, children }: {
  title: string; defaultOpen?: boolean; children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-border last:border-0">
      <button onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between py-2.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors">
        {title}
        <ChevronDown className={cn('h-3 w-3 transition-transform', open && 'rotate-180')} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden">
            <div className="pb-3">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export const UserProfilePanel = memo(function UserProfilePanel({ profile, onChange }: UserProfilePanelProps) {
  const [isEditing, setIsEditing] = useState(false);

  const bmiInfo = useMemo(() => {
    const hasHeight = profile.height > 0;
    const hasWeight = profile.weight > 0;
    if (!hasHeight || !hasWeight) {
      return {
        bmi: '—',
        category: 'Unknown',
        className: 'text-muted-foreground',
        riskText: 'No major risk factors',
      };
    }

    const bmiNum = profile.weight / ((profile.height / 100) ** 2);
    const bmiFixed = bmiNum.toFixed(1);

    let category = 'Normal';
    if (bmiNum < 18.5) category = 'Underweight';
    else if (bmiNum < 25) category = 'Normal';
    else if (bmiNum < 30) category = 'Overweight';
    else category = 'Obesity';

    const className =
      bmiNum < 18.5 || bmiNum >= 30 ? 'text-warning' : bmiNum >= 25 ? 'text-warning' : 'text-safe';

    const kidneyElevated = profile.renalFunction === 'moderate' || profile.renalFunction === 'severe';
    const liverElevated = profile.hepaticFunction === 'moderate' || profile.hepaticFunction === 'severe';
    const heavyAlcohol = profile.alcoholUse === 'heavy';

    let riskText = 'No major risk factors';
    if (kidneyElevated && liverElevated) riskText = 'Kidney and liver sensitivity may be elevated';
    else if (kidneyElevated) riskText = 'Kidney sensitivity may be elevated';
    else if (liverElevated || heavyAlcohol) riskText = 'Liver sensitivity may be elevated';

    return { bmi: bmiFixed, category, className, riskText };
  }, [profile.height, profile.weight, profile.renalFunction, profile.hepaticFunction, profile.alcoholUse]);

  return (
    <div className="space-y-0">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="h-7 w-7 rounded-lg bg-primary/10 flex items-center justify-center">
            <Settings2 className="h-3.5 w-3.5 text-primary" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-foreground">Patient Profile</h2>
            <p className="text-[10px] text-muted-foreground">Clinical parameters</p>
          </div>
        </div>
        <div className="text-right space-y-1">
          <button
            type="button"
            onClick={() => setIsEditing(v => !v)}
            className={cn(
              'px-2 py-1 rounded-lg border text-[10px] font-medium transition-colors',
              isEditing ? 'border-primary/60 bg-primary/10 text-primary' : 'border-border bg-card/60 text-muted-foreground hover:bg-secondary/40 hover:text-foreground',
            )}
          >
            {isEditing ? 'Done' : 'Edit Profile'}
          </button>
          <div>
            <span className="text-[10px] text-muted-foreground block">BMI</span>
            <span className={cn('text-sm font-bold tabular-nums', bmiInfo.className)}>
              {bmiInfo.bmi} ({bmiInfo.category})
            </span>
          </div>
        </div>
      </div>

      {bmiInfo.riskText !== 'No major risk factors' && (
        <p className="text-[11px] text-warning/90 -mt-2 mb-3">{bmiInfo.riskText}</p>
      )}

      <ProfileSection title="Biometrics" defaultOpen>
        <div className="grid grid-cols-1 gap-2">
          <NumberField label="Age" icon={User} value={profile.age} onChange={(v) => onChange({ ...profile, age: v })} min={1} max={120} suffix="yrs" disabled={!isEditing} />
          <NumberField label="Weight" icon={Activity} value={profile.weight} onChange={(v) => onChange({ ...profile, weight: v })} min={1} max={300} suffix="kg" disabled={!isEditing} />
          <NumberField label="Height" icon={Ruler} value={profile.height} onChange={(v) => onChange({ ...profile, height: v })} min={50} max={250} suffix="cm" disabled={!isEditing} />
        </div>
      </ProfileSection>
    </div>
  );
});
