import { getCurrentMember } from "@/lib/current-member";

const CARDS = [
  { label: "Today's shop sales", value: "—" },
  { label: "Today's online orders", value: "—" },
  { label: "Cash in drawer", value: "—" },
  { label: "Low stock count", value: "—" },
  { label: "Sync problems", value: "—" },
  { label: "Orders with stock problem", value: "—" },
];

const QUICK_BUTTONS = ["New sale", "Stock in", "Online orders"];

export default async function Home() {
  const member = await getCurrentMember();

  return (
    <main className="mx-auto max-w-4xl space-y-8 px-4 py-10">
      <div>
        <h1 className="text-2xl font-semibold">{member?.storeName ?? "Home"}</h1>
        <p className="text-sm text-gray-500">Today&apos;s overview.</p>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {CARDS.map((card) => (
          <div key={card.label} className="rounded-lg border bg-white p-4">
            <p className="text-xs text-gray-500">{card.label}</p>
            <p className="mt-1 text-2xl font-semibold">{card.value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-3">
        {QUICK_BUTTONS.map((label) => (
          <button
            key={label}
            type="button"
            disabled
            title="Coming soon"
            className="rounded-md border px-4 py-2 text-sm font-medium text-gray-400"
          >
            {label}
          </button>
        ))}
      </div>
    </main>
  );
}
