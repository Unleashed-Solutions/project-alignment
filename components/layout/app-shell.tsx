import { Sidebar } from "@/components/layout/sidebar";
import { ClientSelector } from "@/components/client-selector";
import { ThemeToggle } from "@/components/theme-toggle";
import { getAllClients, getCurrentClient } from "@/lib/current-client";
import { Toaster } from "@/components/ui/sonner";

export async function AppShell({ children }: { children: React.ReactNode }) {
  const [clients, currentClient] = await Promise.all([getAllClients(), getCurrentClient()]);

  return (
    <div className="flex h-full min-h-screen">
      <Sidebar />
      <div className="flex flex-1 flex-col min-w-0">
        <header className="flex h-14 items-center justify-between border-b px-4 gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-sm font-medium text-muted-foreground whitespace-nowrap hidden sm:inline">
              Active Client:
            </span>
            <ClientSelector clients={clients} currentClientId={currentClient?.id ?? null} />
          </div>
          <ThemeToggle />
        </header>
        <main className="flex-1 overflow-y-auto p-6">{children}</main>
      </div>
      <Toaster />
    </div>
  );
}
