import React from 'react';
import { Routes, Route } from 'react-router-dom';
import AppShell from './components/AppShell';
import DashboardScreen from './screens/DashboardScreen';
import RecordScreen from './screens/RecordScreen';
import ConfirmScreen from './screens/ConfirmScreen';
import BeneficiaryScreen from './screens/BeneficiaryScreen';
import VoiceTestScreen from './screens/VoiceTestScreen';

/**
 * Root Application Component with Routes
 * Routes:
 * - / (dashboard)
 * - /record (recording & transcript)
 * - /confirm (confirmation & correction)
 * - /beneficiary/:id (beneficiary history)
 * - /voice-test (speech recognition and synthesis test sandbox - Prompt 1.4)
 */
export default function App() {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<DashboardScreen />} />
        <Route path="/record" element={<RecordScreen />} />
        <Route path="/confirm" element={<ConfirmScreen />} />
        <Route path="/beneficiary/:id" element={<BeneficiaryScreen />} />
        <Route path="/voice-test" element={<VoiceTestScreen />} />
      </Routes>
    </AppShell>
  );
}
