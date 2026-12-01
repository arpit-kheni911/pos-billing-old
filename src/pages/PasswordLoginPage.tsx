import { useState } from "react";
import { BillingSideCards } from "./BillingSideCards";
import { Button } from "../components/button/Button";
import userImage from "../assets/images/user.png";

export function PasswordLoginPage() {
  const [passcode, setPasscode] = useState("");

  const handleNumber = (num: string) => {
    if (passcode.length < 4) {
      setPasscode((prev) => prev + num);
    }
  };

  const handleDelete = () => {
    setPasscode((prev) => prev.slice(0, -1));
  };

  const handleSubmit = () => {
    console.log("Passcode:", passcode);
  };

  return (
    <>
        {/* Desktop Side Cards */}
      <div className="hidden lg:flex fixed right-0 top-1/2 -translate-y-1/2">
        <BillingSideCards active="password" />
      </div>

      {/* Mobile Side Cards */}
      <div className="lg:hidden mt-1 flex justify-center">
        <BillingSideCards active="password" />
      </div>
      {/* Passcode Card */}
      <div className="w-full max-w-[360px] mx-auto bg-white rounded-[28px] shadow-xl p-6 -mt-1">
        <div className="flex justify-center mb-4">
          <img
            src={userImage}
            alt="User"
            className="w-24 h-24 object-contain -mt-8"
          />
        </div>

        <div className="mb-5 text-center -mt-8 text-[32px] font-serif">
          <h2 className="text-2xl font-normal text-gray-900">
            Login To Your
            <span className="text-[#7B1125]"> Billing Station</span>
          </h2>

          <p className="text-sm text-gray-500 mt-2">
            Enter your passcode
          </p>
        </div>

        <div className="mt-6 flex flex-col items-center text-[#7B1125]">
          {/* Passcode Dots */}
          <div className="flex gap-4 mb-8">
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

          {/* Number Pad */}
          <div className="grid grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
              <Button
                key={num}
                variant="outline"
                onClick={() => handleNumber(num.toString())}
                className="!w-14 !h-14 rounded-full text-gray-700 font-semibold"
              >
                {num}
              </Button>
            ))}

            <Button
              variant="outline"
              onClick={handleDelete}
              className="!w-14 !h-14 rounded-full text-[#7B1125] font-bold"
            >
              ⌫
            </Button>

            <Button
              variant="outline"
              onClick={() => handleNumber("0")}
              className="!w-14 !h-14 rounded-full text-[#7B1125] font-semibold"
            >
              0
            </Button>

            <Button
              variant="outline"
              onClick={handleSubmit}
              className="!w-14 !h-14 rounded-full text-[#7B1125] font-bold"
            >
              ↵
            </Button>
          </div>
        </div>
      </div>

      
    </>
  );
}