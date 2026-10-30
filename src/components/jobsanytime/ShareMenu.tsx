import { useEffect, useState, type ReactNode } from "react";
import { Copy, MoreHorizontal } from "lucide-react";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { canNativeShare, copyText, jobShareText, nativeShare, openWhatsApp, type SharePayload } from "@/lib/share";
import { WhatsAppIcon } from "./WhatsAppIcon";

/** True only in the browser, and only when the device actually has a share sheet. */
function useNativeShare() {
  const [ok, setOk] = useState(false);
  useEffect(() => setOk(canNativeShare()), []);
  return ok;
}

interface ShareMenuProps {
  share: SharePayload;
  /** The trigger element (a Button or icon button). */
  children: ReactNode;
  align?: "start" | "center" | "end" | undefined;
}

/** Share items used everywhere a job can be shared: WhatsApp, copy link, and the phone's own sheet. */
export function ShareMenu({ share, children, align = "end" }: ShareMenuProps) {
  const withSheet = useNativeShare();

  const copy = async () => {
    if (await copyText(share.url)) toast.success("Link copied");
    else toast.error("Couldn't copy the link — please copy it from the address bar.");
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
      <DropdownMenuContent align={align}>
        <DropdownMenuItem onSelect={() => openWhatsApp(jobShareText(share))}>
          <WhatsAppIcon className="text-wa-green" />
          Share on WhatsApp
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void copy()}>
          <Copy className="size-4" aria-hidden />
          Copy link
        </DropdownMenuItem>
        {withSheet ? (
          <DropdownMenuItem onSelect={() => void nativeShare(share)}>
            <MoreHorizontal className="size-4" aria-hidden />
            More…
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
