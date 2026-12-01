import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { FormDrawer } from '../form-drawer/FormDrawer';

interface CustomerGstModalProps {
  open: boolean;
  onClose: () => void;
}

export function CustomerGstModal({ open, onClose }: CustomerGstModalProps) {
  const [gstNo, setGstNo] = useState('');
  const [createGstBill, setCreateGstBill] = useState(true);

  useEffect(() => {
    if (open) {
      setGstNo('');
      setCreateGstBill(true);
    }
  }, [open]);

  return (
    <FormDrawer
      open={open}
      onClose={onClose}
      title="Customer GST Information"
      submitLabel="Save"
      cancelLabel="Cancel"
      onSubmit={onClose}
    >
      <div className="flex flex-col gap-4 mt-1">
        <div className="flex flex-col gap-1.5">
          <label className="text-[12px] font-bold text-gray-700">GST No.</label>
          <input
            type="text"
            value={gstNo}
            onChange={(e) => setGstNo(e.target.value.toUpperCase())}
            placeholder="GST NUMBER"
            className="w-full h-10 px-3 border border-gray-200 rounded-lg text-[13px] text-gray-800 bg-white placeholder:text-gray-400 shadow-xs focus:outline-none focus:border-[#7B1125] focus:ring-1 focus:ring-[#7B1125]/30 transition-colors"
          />
        </div>

        <button
          type="button"
          onClick={() => setCreateGstBill((v) => !v)}
          className="flex items-center gap-2.5 text-[13px] text-gray-800 cursor-pointer select-none text-left w-fit"
        >
          <span
            className={`w-4 h-4 rounded-[4px] border flex items-center justify-center shrink-0 transition-colors ${
              createGstBill
                ? 'bg-[#7B1125] border-[#7B1125] text-white'
                : 'bg-white border-gray-300 hover:border-[#7B1125]/50'
            }`}
            aria-hidden
          >
            {createGstBill && <Check className="w-3 h-3 stroke-[3]" />}
          </span>
          <span>Create GST Bill</span>
        </button>
      </div>
    </FormDrawer>
  );
}
