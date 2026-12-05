import { Outlet, useLocation } from "react-router-dom";
import bannerBg from "../assets/images/background.png";
import billNastLogo from "../assets/images/BillNast_Logo.png";
import logo from "../assets/images/logo.png";
export function AuthLayout() {
  const { pathname } = useLocation();

  return (
    <div
      className="h-screen bg-cover bg-center"
      style={{
        backgroundImage: `url(${bannerBg})`,
      }}
    >
      <div className="min-h-screen w-full flex flex-col items-center justify-center gap-4 overflow-x-hidden">
        <img
          src={
            pathname === "/login-billing-station" || pathname === "/billing-user-login"
              ? billNastLogo
              : logo
          }
          alt="Logo"
          className="h-12 md:h-14 object-contain shrink-0"
        />
        <Outlet />
      </div>
    </div>
  );
}
