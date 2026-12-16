export function KotEmptyState() {
  return (
    <div className="flex min-h-[380px] w-full flex-col items-center justify-center gap-3 bg-white p-8 select-none">
      <svg
        viewBox="0 0 120 120"
        className="h-[120px] w-[120px]"
        fill="none"
        aria-hidden
      >
        <path
          d="M38 46c0-12 10-22 22-22s22 10 22 22v6H38v-6z"
          stroke="#CBD5E1"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M34 52h52c2 0 4 2 4 4v8c0 14-12 26-26 26H56C42 90 30 78 30 64v-8c0-2 2-4 4-4z"
          stroke="#CBD5E1"
          strokeWidth="6"
          strokeLinejoin="round"
        />
        <path
          d="M48 34c0-8 5-14 12-14"
          stroke="#CBD5E1"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path
          d="M40 40l40 40M80 40L40 80"
          stroke="#94A3B8"
          strokeWidth="6"
          strokeLinecap="round"
        />
      </svg>
      <p className="text-[13.5px] font-semibold text-[#718096]">
        There are no kots available.
      </p>
    </div>
  );
}
