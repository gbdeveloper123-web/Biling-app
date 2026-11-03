import React from 'react';
import { SubscriptionPlansSection } from '../components/SubscriptionPlansSection';

export const SubscriptionView: React.FC = () => {
  return (
    <div className="vy-view-container space-y-4">
      <SubscriptionPlansSection
        showUsageDashboard={false}
        showAddOnsStore={true}
        showComparisonMatrix={false}
        showPaymentHistory={false}
      />
    </div>
  );
};

export default SubscriptionView;
