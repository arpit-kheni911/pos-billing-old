import { Outlet } from "react-router-dom";
import bannerBg from "../assets/images/background.png";
import logo from "../assets/images/logo.png";
export function AuthLayout() {
  return (
    <div
      className="h-screen bg-cover bg-center"
      style={{
        backgroundImage: `url(${bannerBg})`,
      }}
    >
      <div className="min-h-screen w-full flex flex-col items-center justify-center gap-4 overflow-x-hidden">
        <img src={logo} alt="Logo" className="h-12 md:h-14 object-contain shrink-0" />
        <Outlet />
      </div>
    </div>
  );
}
