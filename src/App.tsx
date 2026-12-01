import {
  BrowserRouter,
  HashRouter,
  Routes,
  Route,
  Navigate,
} from 'react-router-dom'
import { ProtectedRoute } from './components/ProtectedRoute'
import { DashboardLayout } from './components/DashboardLayout'
import { SyncProvider } from './components/SyncProvider'
import { LegacyDashboardRedirect } from './components/LegacyDashboardRedirect'
import { DashboardHome } from './pages/DashboardHome'
import { User } from './pages/User'
import { ItemsPage } from './pages/ItemsPage'
import './App.css'
import { AuthLayout } from './auth/AuthLayout'
import { LoginMail } from './auth/Login'
import { ResetPassword } from './auth/ResetPassword'
import { Verification } from './auth/Verification'
import { NewPassword } from './auth/NewPassword'
import { SuccessPage } from './auth/SuccessPage'
import { ConnectionError } from './pages/ConnectionError'
import { OrdersPage } from './pages/OrdersPage'
import { Toaster } from 'react-hot-toast'
import { BillingLoginPage } from './pages/LoginBillingStation'
import { BillingUserLoginPage } from './pages/BillingUserLoginPage'
import { PasswordLoginPage } from './pages/PasswordLoginPage'
import { ItemOnOffPage } from './pages/ItemOnOffPage'
import OperationsPage from './pages/OperationsPage'
import MenuConfigurationPage from './pages/MenuConfigurationPage'
import { ItemListingPage } from './pages/ItemListingPage'
import { AddItemPage } from './pages/AddItemPage'
import { AreaManagementPage } from './pages/AreaManagementPage'
import LiveViewPage from './pages/LiveViewPage'
import KotListingPage from './pages/KotListingPage'
import { SettingsPage } from './pages/SettingsPage'
import { CheckUpdatesPage } from './pages/CheckUpdatesPage'
import { HoldPage } from './pages/HoldPage'
import { PrinterConfigPage } from './pages/PrinterConfigPage'
import { PrinterFormPage } from './pages/PrinterFormPage'
import ReportsPage from './pages/ReportsPage'
import OrderSummaryReportPage from './pages/OrderSummaryReportPage'
import SalesSummaryReportPage from './pages/SalesSummaryReportPage'
import ItemSummaryReportPage from './pages/ItemSummaryReportPage'
import CategoryReportPage from './pages/CategoryReportPage'
import RevenueLeakageReportPage from './pages/RevenueLeakageReportPage'
import { useGlobalTooltips } from './hooks/useGlobalTooltips'
import { installToastPolicy } from './utils/toastPolicy'
import { DesktopUpdateBanner } from './components/DesktopUpdateBanner'

installToastPolicy()

const toastStyle = {
  background: '#ffffff',
  color: '#1f2937',
  fontFamily: 'Inter, system-ui, sans-serif',
  fontSize: '12.5px',
  fontWeight: '600',
  borderRadius: '12px',
  boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.05), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
  padding: '12px 18px',
  border: '1px solid #e2e8f0',
};

/** Packaged Electron loads via file:// — BrowserRouter breaks (white screen). */
const isElectronDesktop =
  typeof window !== 'undefined' &&
  (Boolean(window.desktopPrint?.isDesktop) ||
    window.location.protocol === 'file:');

const AppRouter = isElectronDesktop ? HashRouter : BrowserRouter;

function AppShell() {
  return (
    <SyncProvider>
      <DashboardLayout />
    </SyncProvider>
  );
}

function App() {
  useGlobalTooltips();

  return (
    <>
      <Toaster 
        position="top-right" 
        toastOptions={{
          style: toastStyle,
          success: {
            style: {
              ...toastStyle,
              borderLeft: '4px solid #10b981',
            },
            iconTheme: {
              primary: '#10b981',
              secondary: '#ffffff',
            },
          },
          error: {
            style: {
              ...toastStyle,
              borderLeft: '4px solid #ef4444',
            },
            iconTheme: {
              primary: '#ef4444',
              secondary: '#ffffff',
            },
          },
        }}
      />
      <DesktopUpdateBanner />
      <AppRouter>
        <Routes>
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<LoginMail />} />
            <Route path="/forgot-password" element={<ResetPassword />} />
            <Route path="/verify" element={<Verification />} />
            <Route path="/new-password" element={<NewPassword />} />
            <Route path="/success" element={<SuccessPage />} />
            <Route path="/login-billing-station" element={<BillingLoginPage />} />
            <Route path="/billing-user-login" element={<BillingUserLoginPage />} />
            <Route path="/billing-password-page" element={<PasswordLoginPage />} />
          </Route>

          <Route path="/connection-error" element={<ConnectionError />} />

          <Route element={<ProtectedRoute />}>
            <Route element={<AppShell />}>
              {/* Only the home / table screen keeps /dashboard */}
              <Route path="/dashboard" element={<DashboardHome />} />

              <Route path="/users" element={<User />} />
              <Route path="/items" element={<ItemsPage />} />
              <Route path="/hold" element={<HoldPage />} />
              <Route path="/reports" element={<ReportsPage />} />
              <Route path="/reports/order-summary" element={<OrderSummaryReportPage />} />
              <Route path="/reports/sales-summary" element={<SalesSummaryReportPage />} />
              <Route path="/reports/item-summary" element={<ItemSummaryReportPage />} />
              <Route path="/reports/category-summary" element={<CategoryReportPage />} />
              <Route path="/reports/revenue-leakage" element={<RevenueLeakageReportPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/check-updates" element={<CheckUpdatesPage />} />

              {/* Operations hub + pages opened from it */}
              <Route path="/operations" element={<OperationsPage />} />
              <Route path="/operations/orders" element={<LiveViewPage />} />
              <Route path="/operations/item-on-off" element={<ItemOnOffPage />} />
              <Route path="/operations/menu-configuration" element={<MenuConfigurationPage />} />
              <Route path="/operations/menu-configuration/items" element={<ItemListingPage />} />
              <Route path="/operations/menu-configuration/items/:itemId/edit" element={<AddItemPage />} />
              <Route path="/operations/menu-configuration/add-item" element={<AddItemPage />} />
              <Route path="/operations/menu-configuration/areas" element={<AreaManagementPage />} />
              <Route path="/operations/kots" element={<KotListingPage />} />
              <Route path="/operations/live-view" element={<OrdersPage />} />
              <Route path="/operations/printers" element={<PrinterConfigPage />} />
              <Route path="/operations/printers/new" element={<PrinterFormPage />} />
              <Route path="/operations/printers/:printerId/edit" element={<PrinterFormPage />} />
              <Route path="/operations/settings" element={<SettingsPage />} />

              {/* Old /dashboard/<page> bookmarks → unprefixed paths */}
              <Route path="/dashboard/*" element={<LegacyDashboardRedirect />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/login-billing-station" replace />} />
        </Routes>
      </AppRouter>
    </>
  )
}

export default App
