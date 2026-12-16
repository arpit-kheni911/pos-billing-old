import { useState } from 'react';
import {
  Dialog,
  DialogCancelButton,
  DialogPrimaryButton,
} from '../dialog';

interface ContactlessModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (name: string, phone: string) => void;
}

export function ContactlessModal({ open, onClose, onSave }: ContactlessModalProps) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Customer Information"
      size="md"
      footer={
        <>
          <DialogCancelButton onClick={onClose}>Cancel</DialogCancelButton>
          <DialogPrimaryButton
            onClick={() => {
              onSave(name, phone);
              setName('');
              setPhone('');
            }}
          >
            Save
          </DialogPrimaryButton>
        </>
      }
    >
      <div className="space-y-4">
        <div className="space-y-1.5">
          <label className="text-[13px] font-medium text-gray-700">Customer Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-[#7B1125] focus:border-[#7B1125]"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-[13px] font-medium text-gray-700">
            Customer Phone<span className="text-[#7B1125]">*</span>
          </label>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-[#7B1125] focus:border-[#7B1125]"
          />
        </div>

        <p className="text-[13px] font-medium text-[#2d6f8e]">
          Note: Entered phone number will work as a PIN for some time. (Ex 3 hours)
        </p>
      </div>
    </Dialog>
  );
}
