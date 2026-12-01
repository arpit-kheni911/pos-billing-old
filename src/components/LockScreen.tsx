import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { LogOut, Loader2 } from "lucide-react";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import {
  billingUserLogoutFromStation,
  unlockScreen,
} from "../store/slices/authSlice";
import { AuthAPI } from "../services/auth";
import { clearPersistedQueryCache } from "../services/queryClient";
import { Button } from "./button/Button";
import userImage from "../assets/images/user.png";

export function LockScreen() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const user = useAppSelector((s) => s.auth.user);

  const [passcode, setPasscode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [shake, setShake] = useState(false);

  const billerName = user?.email?.split("@")[0] || "biller";
  const outletName = user?.outlet?.name;

  const verify = async (code: string) => {
    setVerifying(true);
    setError(null);
    try {
      const { verified } = await AuthAPI.verifyPasscode(code);
      if (verified) {
        setPasscode("");
        dispatch(unlockScreen());
      } else {
        throw new Error("Invalid passcode");
      }
    } catch (err: any) {
      const message =
        err?.response?.data?.message || err?.message || "Invalid passcode";
      setError(message);
      setPasscode("");
      setShake(true);
      setTimeout(() => setShake(false), 500);
    } finally {
      setVerifying(false);
    }
  };

  const handleNumber = (num: string) => {
    if (verifying) return;
    setError(null);
    setPasscode((prev) => (prev.length < 4 ? prev + num : prev));
  };

  const handleDelete = () => {
    if (verifying) return;
    setError(null);
    setPasscode((prev) => prev.slice(0, -1));
  };

  const handleSubmit = () => {
    if (verifying) return;
    if (passcode.length === 4) {
      verify(passcode);
    } else {
      setError("Enter your 4-digit passcode");
    }
  };

  // Auto-submit once 4 digits are entered.
  useEffect(() => {
    if (passcode.length === 4 && !verifying) {
      verify(passcode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [passcode]);

  // Support physical keyboard input.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key >= "0" && e.key <= "9") handleNumber(e.key);
      else if (e.key === "Backspace") handleDelete();
      else if (e.key === "Enter") handleSubmit();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [passcode, verifying]);

  const handleLogout = () => {
    void clearPersistedQueryCache();
    void dispatch(billingUserLogoutFromStation()).finally(() => {
      navigate("/billing-user-login", { replace: true });
    });
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#7B1125]/20 backdrop-blur-md p-4">
      <div
        className={`w-full max-w-[360px] bg-white rounded-[28px] shadow-2xl p-6 ${
          shake ? "animate-shake" : ""
        }`}
      >
        <div className="flex justify-center mb-2">
          <img
            src={userImage}
            alt="User"
            className="w-24 h-24 object-contain -mt-12"
          />
        </div>

        <div className="mb-4 text-center -mt-6">
          <h2 className="text-2xl font-normal text-gray-900">
            Session <span className="text-[#7B1125]">Locked</span>
          </h2>
          <p className="text-sm text-gray-500 mt-2">
            Enter your passcode to resume billing
          </p>
          <p className="text-xs text-gray-400 mt-1">
            {billerName}
            {outletName ? ` · ${outletName}` : ""}
          </p>
        </div>

        <div className="mt-4 flex flex-col items-center text-[#7B1125]">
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

          <button
            type="button"
            onClick={handleLogout}
            className="mt-6 flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-[#7B1125] transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      </div>
    </div>
  );
}
