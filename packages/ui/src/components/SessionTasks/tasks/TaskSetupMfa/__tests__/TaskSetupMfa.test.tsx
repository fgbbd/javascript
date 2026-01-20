import { act } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { bindCreateFixtures } from '@/test/create-fixtures';
import { render, waitFor } from '@/test/utils';

import { TaskSetupMFA } from '..';

const { createFixtures } = bindCreateFixtures('TaskSetupMFA');

describe('TaskSetupMFA', () => {
  describe('Task Guard', () => {
    it('does not render component without existing session task', async () => {
      const { wrapper } = await createFixtures(f => {
        f.withUser({
          email_addresses: ['test@clerk.com'],
          identifier: 'test@clerk.com',
        });
        f.withAuthenticatorApp();
      });

      const { queryByText, queryByRole } = render(<TaskSetupMFA />, { wrapper });

      expect(queryByText('Set up two-step verification')).not.toBeInTheDocument();
      expect(queryByRole('link', { name: /sign out/i })).not.toBeInTheDocument();
    });

    it('renders component when session task exists', async () => {
      const { wrapper } = await createFixtures(f => {
        f.withUser({
          email_addresses: ['test@clerk.com'],
          identifier: 'test@clerk.com',
          tasks: [{ key: 'setup-mfa' }],
        });
        f.withAuthenticatorApp();
      });

      const { findByText } = render(<TaskSetupMFA />, { wrapper });

      expect(await findByText('Set up two-step verification')).toBeInTheDocument();
    });
  });
});
