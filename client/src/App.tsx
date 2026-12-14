import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";
import Eligibility from "./pages/Eligibility";
import CalculatorPage from "./pages/CalculatorPage";
import Apply from "./pages/Apply";
import Track from "./pages/Track";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import ApplicationDetail from "./pages/ApplicationDetail";
import Ops from "./pages/Ops";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/eligibility" component={Eligibility} />
      <Route path="/calculator" component={CalculatorPage} />
      <Route path="/apply" component={Apply} />
      <Route path="/track" component={Track} />
      <Route path="/login" component={Login} />
      <Route path="/register" component={Register} />
      <Route path="/dashboard" component={Dashboard} />
      <Route path="/dashboard/applications/:reference" component={ApplicationDetail} />
      <Route path="/ops" component={Ops} />
      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster position="top-center" richColors closeButton />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
