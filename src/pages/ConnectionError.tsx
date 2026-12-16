import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import logo from '../assets/images/logo.png';
import { Button } from '../components/button/Button';

export function ConnectionError() {
  const navigate = useNavigate();

  const handleReload = () => {
    toast.success('Reloading application...');
    setTimeout(() => {
      window.location.reload();
    }, 1000);
  };

  const handleChangeAddress = () => {
    toast.error('Server configuration is locked by administrator.', {
      icon: '🔒',
    });
  };

  const handleFixScreen = () => {
    const resolveToast = toast.loading('Calibrating screen parameters...');
    setTimeout(() => {
      toast.success('Screen calibration successful!', {
        id: resolveToast,
      });
    }, 1500);
  };

  return (
    <div className="flex flex-col min-h-screen bg-gray-50/50 font-sans text-gray-700 selection:bg-[#7B1125]/10 selection:text-[#7B1125]">
      {/* Top Header */}
      <header className="w-full h-14 bg-white flex items-center justify-between px-6 sm:px-10 shrink-0">
        <div className="flex items-center gap-3 cursor-pointer" onClick={() => navigate('/')}>
          <img src={logo} alt="POSS Logo" className="h-7 object-contain" />
        </div>
        <div>
          <span className="text-[#7B1125] font-bold text-[11.5px] tracking-wider bg-[#FAF0F1] px-2.5 py-1 rounded-full border border-[#7B1125]/10">
            Restaurant Code R - 365753
          </span>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 flex flex-col items-center justify-center px-6 py-6 max-w-4xl mx-auto w-full">
        {/* Connection Status Card */}
        <div className="w-full bg-white rounded-2xl shadow-[0_12px_36px_-12px_rgba(0,0,0,0.04)] p-6 sm:py-6 sm:px-8 flex flex-col items-center text-center">
          
          {/* Laptop SVG Status Illustration */}
          <div className="relative flex items-center justify-center w-24 h-24 mb-4 select-none group">
            {/* Pulsing glow background */}
            <div className="absolute inset-0 bg-red-100 rounded-full blur-2xl opacity-20 group-hover:opacity-35 transition-opacity duration-500" />
            
            {/* Wifi signal arches */}
            <svg className="w-16 h-16 text-gray-300 absolute -top-1.5 transition-transform duration-700 group-hover:scale-105" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M5 12a10 10 0 0 1 14 0" strokeDasharray="3 3" />
              <path d="M8.5 15.5a5 5 0 0 1 7 0" />
              <circle cx="12" cy="19" r="1.5" className="fill-current text-[#7B1125]" />
            </svg>
            
            {/* Laptop body */}
            <div className="absolute top-9 flex flex-col items-center">
              {/* Screen */}
              <div className="w-20 h-12.5 border-[3px] border-gray-400 bg-white rounded-t-xl flex items-center justify-center relative overflow-hidden shadow-xs">
                {/* Horizontal dotted connector */}
                <div className="absolute inset-x-0 top-1/2 border-t border-dotted border-gray-300"></div>
                
                {/* X Circle inside screen */}
                <div className="z-10 w-6 h-6 bg-[#7B1125] rounded-full flex items-center justify-center text-white shadow-md animate-pulse">
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </div>
              </div>
              
              {/* Base */}
              <div className="w-24 h-2 bg-gray-400 rounded-b-lg relative shadow-xs">
                <div className="w-7 h-0.5 bg-gray-500 mx-auto rounded-full mt-0.5"></div>
              </div>
            </div>
          </div>

          {/* Heading */}
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight mb-2.5">
            Connection to <span className="font-mono text-[#7B1125] bg-[#FAF0F1] px-2 py-0.5 rounded-lg border border-[#7B1125]/10">192.168.1.5</span> failed.
          </h1>

          {/* Subtext */}
          <p className="text-[13px] sm:text-[13.5px] text-gray-500 max-w-xl leading-relaxed mb-5">
            Server with address <span className="font-mono font-semibold text-gray-700 bg-gray-100 px-1.5 py-0.5 rounded">[ 192.168.1.5 ]</span> is not searchable. Make sure it is up & running to avoid this screen.
          </p>

          {/* Primary Actions */}
          <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto mb-6">
            <Button
              variant="primary"
              onClick={handleChangeAddress}
              className="px-5 h-9.5 text-[12px] font-bold shadow-[0_4px_12px_rgba(123,17,37,0.12)] hover:shadow-[0_6px_18px_rgba(123,17,37,0.2)] hover:scale-[1.01] active:scale-[0.99] transition-all rounded-lg"
            >
              Change Server Address
            </Button>
            <Button
              variant="primary"
              onClick={handleReload}
              className="px-5 h-9.5 text-[12px] font-bold shadow-[0_4px_12px_rgba(123,17,37,0.12)] hover:shadow-[0_6px_18px_rgba(123,17,37,0.2)] hover:scale-[1.01] active:scale-[0.99] transition-all rounded-lg"
            >
              Reload Application
            </Button>
          </div>

          {/* Divider */}
          <div className="w-full border-t border-gray-100 my-1" />

          {/* Troubleshooting Subsection */}
          <div className="mt-5 w-full max-w-lg">
            <p className="text-[12.5px] text-gray-500 leading-relaxed mb-3.5">
              If you are getting this screen after updating your application, click below to troubleshoot.
            </p>
            <Button
              variant="primary"
              onClick={handleFixScreen}
              className="px-6 h-9 text-[11.5px] font-bold shadow-[0_4px_10px_rgba(123,17,37,0.1)] hover:shadow-[0_6px_15px_rgba(123,17,37,0.18)] hover:scale-[1.01] active:scale-[0.99] transition-all rounded-lg"
            >
              Fix My Screen
            </Button>
          </div>
        </div>

        {/* Support Section */}
        <div className="w-full mt-6 text-center flex flex-col items-center shrink-0">
          <p className="text-[12.5px] text-gray-500 font-medium mb-4">
            If you face any problem still, please call us on{' '}
            <a href="tel:07969223344" className="text-[#7B1125] font-bold hover:underline decoration-2 underline-offset-2 transition-all">
              07969 223344
            </a>{' '}
            for further information.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full max-w-lg">
            {/* Quick Help Link Card */}
            <a
              href="tel:07969223344"
              className="group flex flex-col items-center bg-white py-3.5 px-4 rounded-xl border border-gray-150 shadow-xs hover:shadow-md hover:border-[#7B1125]/20 transition-all duration-300"
            >
              <span className="text-[10px] uppercase tracking-wider text-gray-400 font-semibold mb-1">Need Quick Help?</span>
              <div className="flex items-center gap-2 text-[#7B1125] font-bold text-xs sm:text-sm">
                <div className="w-7 h-7 rounded-full bg-[#FAF0F1] flex items-center justify-center group-hover:scale-105 transition-transform duration-300 shadow-xs">
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.94.725l.548 2.2a1 1 0 01-.321.988l-1.305.98a10.582 10.582 0 004.872 4.872l.98-1.305a1 1 0 01.988-.321l2.2.548a1 1 0 01.725.94V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                  </svg>
                </div>
                <span>07969 223344</span>
              </div>
            </a>

            {/* Email Support Link Card */}
            <a
              href="mailto:support@petpooja.com"
              className="group flex flex-col items-center bg-white py-3.5 px-4 rounded-xl border border-gray-150 shadow-xs hover:shadow-md hover:border-[#7B1125]/20 transition-all duration-300"
            >
              <span className="text-[10px] uppercase tracking-wider text-gray-400 font-semibold mb-1">Contact for Support</span>
              <div className="flex items-center gap-2 text-[#7B1125] font-bold text-xs sm:text-sm">
                <div className="w-7 h-7 rounded-full bg-[#FAF0F1] flex items-center justify-center group-hover:scale-105 transition-transform duration-300 shadow-xs">
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                </div>
                <span>support@petpooja.com</span>
              </div>
            </a>
          </div>
        </div>
      </main>
    </div>
  );
}
