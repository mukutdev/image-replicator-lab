import { useEffect, useState } from "react";
import { Toaster as Sonner } from "sonner";
import { AnimatedCheck } from "@/components/motion/Framer";

type ToasterProps = React.ComponentProps<typeof Sonner>;

/** One toast style app-wide: bottom center on phones, top right on desktop. */
const Toaster = ({ ...props }: ToasterProps) => {
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const on = () => setMobile(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return (
    <Sonner
      className="toaster group"
      position={mobile ? "bottom-center" : "top-right"}
      duration={4000}
      closeButton
      richColors={false}
      icons={{ success: <AnimatedCheck className="text-emerald" /> }}
      toastOptions={{
        classNames: {
          toast:
            "group toast font-sans group-[.toaster]:rounded-xl group-[.toaster]:bg-surface group-[.toaster]:text-ink group-[.toaster]:border-border group-[.toaster]:shadow-lg",
          title: "font-semibold",
          description: "group-[.toast]:text-muted-foreground",
          success: "[&_[data-icon]]:text-emerald",
          error: "group-[.toaster]:border-destructive/40 [&_[data-icon]]:text-destructive",
          actionButton: "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
          cancelButton: "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
