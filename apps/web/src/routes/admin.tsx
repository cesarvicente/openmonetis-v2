import { createFileRoute } from "@tanstack/react-router";
import { ShieldUser, UserCog, Users } from "lucide-react";
import { AdminRoute } from "@/components/auth/admin-route";
import { Navbar } from "@/components/navigation/navbar";
import { PageHeader } from "@/components/page-header";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AdvisorLinksSettings } from "@/features/advisors/components/advisor-links-settings";
import { SignupAllowlistSettings } from "@/features/signup-allowlist/components/signup-allowlist-settings";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "Painel admin · OpenMonetis" }] }),
  component: AdminPage,
});

function AdminPage() {
  return (
    <AdminRoute>
      <main className="min-h-svh bg-background">
        <Navbar />
        <section className="app-page project-container">
          <PageHeader
            breadcrumbs={[{ label: "Visão geral", href: "/dashboard" }, { label: "Painel admin" }]}
            description="Gerencie quem pode acessar esta instalação e quem é consultor de quem."
            eyebrow="Administração"
            icon={<ShieldUser aria-hidden="true" className="size-5" />}
            title="Painel admin"
          />
          <Tabs className="min-w-0 gap-0" defaultValue="signup-allowlist">
            <TabsList className="min-w-max" variant="line">
              <TabsTrigger value="signup-allowlist">
                <Users aria-hidden="true" />
                E-mails autorizados
              </TabsTrigger>
              <TabsTrigger value="advisors">
                <UserCog aria-hidden="true" />
                Consultores
              </TabsTrigger>
            </TabsList>
            <TabsContent className="pt-5" value="signup-allowlist">
              <SignupAllowlistSettings />
            </TabsContent>
            <TabsContent className="pt-5" value="advisors">
              <AdvisorLinksSettings />
            </TabsContent>
          </Tabs>
        </section>
      </main>
    </AdminRoute>
  );
}
