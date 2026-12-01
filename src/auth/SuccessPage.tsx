import { Link } from 'react-router-dom';
import { AuthCard } from '../components/AuthCard';

export function SuccessPage() {
  return (
    <AuthCard
      title={<span className="text-center block leading-[1.2]">Password updated<br />successfully</span>}
    >
      <div className="flex flex-col items-center justify-center pb-2">
        <div className="w-[90px] h-[90px] bg-[#6B0D1A] rounded-full flex items-center justify-center shadow-md mb-8">
          <svg className="w-12 h-12 text-white ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={4}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </div>
        
        <Link 
          to="/login" 
          style={{ color: '#7B1125' }}
          className="flex items-center gap-2 font-bold hover:text-[#5a0c1a] hover:underline transition-colors text-[15px]"
        >
          Sign In
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M14 5l7 7m0 0l-7 7m7-7H3" />
          </svg>
        </Link>
      </div>
    </AuthCard>
  );
}
