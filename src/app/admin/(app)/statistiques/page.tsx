import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { recipientViews, recipients, verses } from "@/db/schema";
import { ensureSeed } from "@/db/seed";
import { dashboardStats } from "@/server/queries";
import { Icon, ProgressBar, SectionTitle, StatCard, StatusBadge } from "@/components/ui";
import { THEMES } from "@/lib/verse-bank";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata = { title: "Statistiques" };

export default async function StatisticsPage() {
  await ensureSeed();
  const stats = await dashboardStats();

  const themeDistribution = await db
    .select({ theme: verses.theme, total: sql<number>`count(${recipients.id})` })
    .from(recipients)
    .innerJoin(verses, eq(verses.id, recipients.verseId))
    .groupBy(verses.theme)
    .orderBy(desc(sql`count(${recipients.id})`));

  const recentViews = await db
    .select({
      id: recipientViews.id,
      firstName: recipients.firstName,
      lastName: recipients.lastName,
      event: recipientViews.event,
      viewedAt: recipientViews.viewedAt,
      userAgent: recipientViews.userAgent,
      campaignId: recipients.campaignId,
    })
    .from(recipientViews)
    .innerJoin(recipients, eq(recipients.id, recipientViews.recipientId))
    .orderBy(desc(recipientViews.viewedAt))
    .limit(14);

  const topOpened = await db
    .select({
      id: recipients.id,
      firstName: recipients.firstName,
      lastName: recipients.lastName,
      viewCount: recipients.viewCount,
      lastViewedAt: recipients.lastViewedAt,
      shareStatus: recipients.shareStatus,
      campaignId: recipients.campaignId,
    })
    .from(recipients)
    .where(sql`${recipients.viewCount} > 0`)
    .orderBy(desc(recipients.viewCount))
    .limit(8);

  const dailyViews = await db
    .select({
      day: sql<string>`to_char(${recipientViews.viewedAt}, 'YYYY-MM-DD')`,
      total: sql<number>`count(${recipientViews.id})`,
    })
    .from(recipientViews)
    .groupBy(sql`to_char(${recipientViews.viewedAt}, 'YYYY-MM-DD')`)
    .orderBy(desc(sql`to_char(${recipientViews.viewedAt}, 'YYYY-MM-DD')`))
    .limit(14);

  const maxTheme = Math.max(1, ...themeDistribution.map((row) => Number(row.total)));
  const maxDaily = Math.max(1, ...dailyViews.map((row) => Number(row.total)));

  return (
    <div>
      <SectionTitle
        title="Statistiques de consultation"
        subtitle="Suivi des quatre états : lien généré, message préparé, message partagé par l'administrateur, carte consultée par le destinataire."
        icon="chart"
        action={
          <Link href="/admin/statistiques" className="btn btn-ghost">
            <Icon name="refresh" className="h-4 w-4" /> Actualiser
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Campagnes" value={stats.campaigns} icon="campaign" tone="gold" />
        <StatCard label="Destinataires" value={stats.recipients} icon="users" tone="blue" />
        <StatCard label="Liens générés" value={stats.links} icon="link" tone="gold" />
        <StatCard label="Liens partagés" value={stats.shared} icon="whatsapp" tone="green" hint={`${stats.shareRate} % des destinataires`} />
        <StatCard label="Cartes consultées" value={stats.viewed} icon="eye" tone="green" hint={`${stats.openRate} % · ${stats.totalViews} ouvertures`} />
        <StatCard label="Cartes non ouvertes" value={stats.notViewed} icon="clock" tone="red" hint="À relancer sur WhatsApp" />
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <div className="panel p-5">
          <h2 className="serif mb-4 text-xl text-cream">Entonnoir de distribution</h2>
          <div className="space-y-4">
            <ProgressBar value={stats.recipients ? 100 : 0} label={`Destinataires enregistrés (${stats.recipients})`} />
            <ProgressBar
              value={stats.recipients ? Math.round((stats.links / stats.recipients) * 100) : 0}
              label={`Liens générés (${stats.links})`}
            />
            <ProgressBar
              value={stats.recipients ? Math.round((stats.prepared / stats.recipients) * 100) : 0}
              label={`Messages préparés (${stats.prepared})`}
            />
            <ProgressBar
              value={stats.shareRate}
              label={`Messages partagés (${stats.shared})`}
            />
            <ProgressBar value={stats.openRate} label={`Cartes consultées (${stats.viewed})`} />
          </div>
          <p className="mt-4 text-xs leading-relaxed text-cream/45">
            Le partage est déclaré manuellement par l'administrateur après envoi sur WhatsApp : ce n'est pas une
            confirmation technique de remise.
          </p>
        </div>

        <div className="panel p-5">
          <h2 className="serif mb-4 text-xl text-cream">Consultations par jour</h2>
          {dailyViews.length === 0 ? (
            <p className="py-8 text-center text-sm text-cream/50">Aucune consultation enregistrée pour l'instant.</p>
          ) : (
            <div className="flex h-40 items-end gap-1.5">
              {dailyViews
                .slice()
                .reverse()
                .map((row) => (
                  <div key={row.day} className="group flex flex-1 flex-col items-center gap-1">
                    <span className="text-[0.6rem] text-gold-200 opacity-0 transition-opacity group-hover:opacity-100">
                      {row.total}
                    </span>
                    <div
                      className="w-full rounded-t bg-gradient-to-t from-gold-600 to-gold-300"
                      style={{ height: `${Math.max(6, (Number(row.total) / maxDaily) * 100)}%` }}
                      title={`${row.day} — ${row.total} consultation(s)`}
                    />
                    <span className="text-[0.55rem] text-cream/40">{row.day.slice(8)}</span>
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <div className="panel p-5">
          <h2 className="serif mb-4 text-xl text-cream">Thèmes des versets attribués</h2>
          {themeDistribution.length === 0 ? (
            <p className="py-6 text-center text-sm text-cream/50">Aucun verset attribué pour le moment.</p>
          ) : (
            <ul className="space-y-3">
              {themeDistribution.map((row) => (
                <li key={row.theme}>
                  <div className="mb-1 flex justify-between text-xs text-cream/60">
                    <span>{THEMES.find((theme) => theme.id === row.theme)?.label ?? row.theme}</span>
                    <span>{row.total} destinataire(s)</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/8">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-gold-300 to-gold-600"
                      style={{ width: `${(Number(row.total) / maxTheme) * 100}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="panel overflow-hidden">
          <div className="border-b border-white/8 px-5 py-4">
            <h2 className="serif text-xl text-cream">Cartes les plus consultées</h2>
          </div>
          {topOpened.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-cream/50">Aucune ouverture enregistrée.</p>
          ) : (
            <table className="table-vino">
              <thead>
                <tr>
                  <th>Destinataire</th>
                  <th>Ouvertures</th>
                  <th>Dernière visite</th>
                  <th>Statut</th>
                </tr>
              </thead>
              <tbody>
                {topOpened.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <Link href={`/admin/campaigns/${row.campaignId}`} className="text-cream hover:text-gold-200">
                        {row.firstName} {row.lastName}
                      </Link>
                    </td>
                    <td className="serif text-lg text-gold-200">{row.viewCount}</td>
                    <td className="text-xs text-cream/55">{formatDateTime(row.lastViewedAt)}</td>
                    <td>
                      <StatusBadge status={row.shareStatus} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <div className="panel mt-5 overflow-hidden">
        <div className="border-b border-white/8 px-5 py-4">
          <h2 className="serif text-xl text-cream">Dernières consultations</h2>
        </div>
        {recentViews.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-cream/50">Aucune activité récente.</p>
        ) : (
          <div className="scroll-slim max-h-96 overflow-auto">
            <table className="table-vino">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Destinataire</th>
                  <th>Événement</th>
                  <th>Appareil</th>
                </tr>
              </thead>
              <tbody>
                {recentViews.map((row) => (
                  <tr key={row.id}>
                    <td className="whitespace-nowrap text-xs text-cream/60">{formatDateTime(row.viewedAt)}</td>
                    <td className="text-cream">{row.firstName} {row.lastName}</td>
                    <td>
                      <span className="badge badge-muted">
                        {row.event === "open" ? "Ouverture de la carte" : row.event === "music" ? "Musique lancée" : row.event === "verse" ? "Verset affiché" : row.event === "reveal" ? "Animation ouverte" : row.event}
                      </span>
                    </td>
                    <td className="max-w-[280px] truncate text-xs text-cream/40">{row.userAgent ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="panel mt-5 p-5">
        <h2 className="serif mb-4 text-xl text-cream">Détail par campagne</h2>
        {stats.perCampaign.length === 0 ? (
          <p className="py-4 text-center text-sm text-cream/50">Aucune campagne.</p>
        ) : (
          <div className="scroll-slim overflow-auto">
            <table className="table-vino">
              <thead>
                <tr>
                  <th>Campagne</th>
                  <th>Statut</th>
                  <th>Destinataires</th>
                  <th>Partagés</th>
                  <th>Consultées</th>
                  <th className="min-w-[180px]">Taux d'ouverture</th>
                </tr>
              </thead>
              <tbody>
                {stats.perCampaign.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <Link href={`/admin/campaigns/${row.id}`} className="text-cream hover:text-gold-200">
                        {row.name}
                      </Link>
                      <span className="block text-xs text-cream/40">Année {row.year}</span>
                    </td>
                    <td>
                      <StatusBadge status={row.status} />
                    </td>
                    <td>{row.recipients}</td>
                    <td>{row.shared}</td>
                    <td>{row.viewed}</td>
                    <td>
                      <ProgressBar value={row.openRate} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
