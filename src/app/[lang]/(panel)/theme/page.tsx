import { Suspense } from "react";
import { ThemePicker } from "@/components/admin/theme-picker";
import { PageHeader, Skeleton } from "@/components/ui/primitives";
import { getI18n, titled } from "@/i18n/rsc";
import { requireEmployee } from "@/server/session";
import { getComingNewYear, getThemeId, getThemeSetting } from "@/server/theme";

export const generateMetadata = () => titled((t) => t.admin.shell.items.theme);

export default async function ThemePage() {
  const th = (await getI18n()).t.admin.content.theme;
  return (
    <>
      <PageHeader title={th.title} description={th.description} />
      <Suspense fallback={<Skeleton className="h-96 rounded-card" />}>
        <Body />
      </Suspense>
    </>
  );
}

async function Body() {
  await requireEmployee("theme.manage");
  const [{ id, seasons }, showing, newYear] = await Promise.all([getThemeSetting(), getThemeId(), getComingNewYear()]);
  return <ThemePicker current={id} seasons={seasons} showing={showing} newYear={newYear} />;
}
