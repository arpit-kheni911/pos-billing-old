import { Loader2 } from "lucide-react";
import { Button } from "./button/Button";

type Props = {
  passcode: string;
  error?: string | null;
  verifying: boolean;
  handleNumber: (digit: string) => void;
  handleDelete: () => void;
  handleSubmit: () => void;
};

export function PinKeypad({ passcode, error, verifying, handleNumber, handleDelete, handleSubmit }: Props) {
  return (
    <>
      {/* Passcode Dots */}
      <div className="flex gap-4 mb-6">
        {[0, 1, 2, 3].map((index) => (
          <div
            key={index}
            className="w-5 h-5 rounded-full border border-gray-300 flex items-center justify-center"
          >
            {passcode[index] && (
              <div className="w-2.5 h-2.5 rounded-full bg-[#7B1125]" />
            )}
          </div>
        ))}
      </div>

      {error && (
        <p className="text-xs font-medium text-red-600 mb-3 -mt-2">
          {error}
        </p>
      )}

      {/* Number Pad */}
      <div className="grid grid-cols-3 gap-4">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
          <Button
            key={num}
            variant="outline"
            onClick={() => handleNumber(num.toString())}
            disabled={verifying}
            className="!w-14 !h-14 rounded-full text-gray-700 font-semibold"
          >
            {num}
          </Button>
        ))}

        <Button
          variant="outline"
          onClick={handleDelete}
          disabled={verifying}
          className="!w-14 !h-14 rounded-full text-[#7B1125] font-bold"
        >
          ⌫
        </Button>

        <Button
          variant="outline"
          onClick={() => handleNumber("0")}
          disabled={verifying}
          className="!w-14 !h-14 rounded-full text-[#7B1125] font-semibold"
        >
          0
        </Button>

        <Button
          variant="outline"
          onClick={handleSubmit}
          disabled={verifying}
          className="!w-14 !h-14 rounded-full text-[#7B1125] font-bold"
        >
          {verifying ? (
            <Loader2 className="w-5 h-5 animate-spin mx-auto" />
          ) : (
            "↵"
          )}
        </Button>
      </div>
    </>
  );
}
