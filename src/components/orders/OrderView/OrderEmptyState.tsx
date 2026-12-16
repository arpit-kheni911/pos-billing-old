export function OrderEmptyState() {
  return (
    <div className="flex flex-col items-center justify-center h-full min-h-[380px] w-full bg-white rounded-xl border border-gray-200/80 shadow-[0_4px_12px_rgba(0,0,0,0.02)] gap-4 p-8 select-none">
      {/* Custom Plate, Fork, and Knife graphic */}
      <div className="flex items-center justify-center mb-1">
        <svg 
          viewBox="0 0 100 100" 
          style={{ width: '120px', height: '120px', display: 'block' }} 
          fill="none"
        >
          {/* Plate */}
          <circle cx="50" cy="50" r="30" stroke="#E2E8F0" strokeWidth="6" />
          <circle cx="50" cy="50" r="22" stroke="#CBD5E1" strokeWidth="1.5" strokeDasharray="3 3" />
          
          {/* Fork on the left */}
          <path 
            d="M28 32v18c0 2.2 1.8 4 4 4v16c0 1.1 0.9 2 2 2s2-0.9 2-2V54c2.2 0 4-1.8 4-4V32h-1.5v12h-1.5V32h-1.5v12h-1.5V32H28z" 
            fill="#94A3B8" 
          />
          
          {/* Knife on the right */}
          <path 
            d="M68 32v18h8V32c0-4-3.5-5-8-5v5zm0 20v16c0 1.1 0.9 2 2 2s2-0.9 2-2V52h-4z" 
            fill="#94A3B8" 
          />
        </svg>
      </div>
      <p 
        className="text-[13.5px] font-semibold mt-1" 
        style={{ color: '#718096' }}
      >
        There are no orders available.
      </p>
    </div>
  );
}
