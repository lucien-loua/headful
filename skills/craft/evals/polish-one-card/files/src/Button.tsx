import { clsx } from "clsx";

export function Button({ className, ...props }: React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={clsx(
        "h-10 rounded-card bg-ink px-4 text-sm font-medium text-white",
        "transition-[background-color,scale] duration-150 ease-ui active:scale-[0.97]",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        className
      )}
      {...props}
    />
  );
}
