import React from 'react';
import { Routes, Route } from 'react-router-dom';
import AppShell from './components/AppShell';
import DashboardScreen from './screens/DashboardScreen';
import RecordScreen from './screens/RecordScreen';
import ConfirmScreen from './screens/ConfirmScreen';
import BeneficiaryScreen from './screens/BeneficiaryScreen';

/**
 * Root Application Component with Routes
 * Routes required by Prompt 1.1:
 * - / (dashboard)
 * - /record (recording & transcript)
 * - /confirm (confirmation & correction)
 * - /beneficiary/:id (beneficiary history)
 */
export default function App() {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<DashboardScreen />} />
        <Route path="/record" element={<RecordScreen />} />
        <Route path="/confirm" element={<ConfirmScreen />} />
        <Route path="/beneficiary/:id" element={<BeneficiaryScreen />} />
      </Routes>
    </AppShell>
  );
}
