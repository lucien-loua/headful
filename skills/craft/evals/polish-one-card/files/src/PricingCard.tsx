import { motion } from "motion/react";

type Plan = { id: string; name: string; price: number; blurb: string; popular?: boolean };

export function PricingCard({ plan, onSelect }: { plan: Plan; onSelect: (id: string) => void }) {
  return (
    <div
      onClick={() => onSelect(plan.id)}
      className="cursor-pointer rounded-2xl border border-border bg-surface p-2 transition-all duration-500 ease-in hover:scale-110 hover:shadow-2xl active:scale-75"
    >
      <div className="rounded-2xl bg-neutral-50 p-4">
        {plan.popular && (
          <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="text-xs text-muted">
            Popular
          </motion.span>
        )}
        <h3 className="text-lg font-semibold text-ink">{plan.name}</h3>
        <p className="text-3xl font-bold text-ink">{plan.price} €</p>
        <p className="text-sm text-muted">{plan.blurb}</p>
      </div>
    </div>
  );
}
