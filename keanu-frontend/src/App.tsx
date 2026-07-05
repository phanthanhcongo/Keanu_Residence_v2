import React from "react";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthContext";
import { SocketProvider } from "./contexts/SocketContext";
import { CurrencyProvider } from "./contexts/CurrencyContext";
import { RouteTransitionProvider } from "./contexts/RouteTransitionContext";
import AppRoutes from "./routes";
import { captureFbclid } from "./utils/fbclid";

export default function App() {
  // Capture the Facebook Click ID (fbclid) from the landing URL as early as
  // possible. It only appears on the first visit from an ad, so we grab and
  // persist it immediately — it's still available when the visitor signs up.
  React.useEffect(() => {
    captureFbclid();
  }, []);

  return (
    <AuthProvider>
      <SocketProvider>
        <CurrencyProvider>
          <BrowserRouter>
            <RouteTransitionProvider>
              <AppRoutes />
            </RouteTransitionProvider>
          </BrowserRouter>
        </CurrencyProvider>
      </SocketProvider>
    </AuthProvider>
  );
}
