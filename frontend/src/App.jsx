import { AuthProvider, CompanyProvider } from './context';
import AppRouter from './routes/AppRouter';

export default function App() {
  return (
    <CompanyProvider>
      <AuthProvider>
        <AppRouter />
      </AuthProvider>
    </CompanyProvider>
  );
}
