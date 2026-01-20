import type { VerificationStrategy } from '@clerk/shared/types';

import { Actions } from '@/elements/Actions';
import { useCardState } from '@/elements/contexts';
import { PreviewButton } from '@/elements/PreviewButton';
import { AuthApp, Mobile } from '@/icons';
import { Col, descriptors, Flex, Icon, localizationKeys, Text } from '@/ui/customizables';
import { Card } from '@/ui/elements/Card';
import { Header } from '@/ui/elements/Header';

import { MFA_METHODS_TO_STEP } from './constants';
import { SharedFooterActionForSignOut } from './shared';

type SetupMfaStartScreenProps = {
  availableMethods: VerificationStrategy[];
  goToStep: (step: number) => void;
};

const getMethodIconAndLabel = (method: VerificationStrategy) => {
  switch (method) {
    case 'totp':
      return { icon: <Icon icon={AuthApp} />, label: localizationKeys('taskSetupMfa.start.methodSelection.totp') };
    case 'phone_code':
      return {
        icon: <Icon icon={Mobile} />,
        label: localizationKeys('taskSetupMfa.start.methodSelection.phoneCode'),
      };
    default:
      return { icon: null, label: null };
  }
};

export const SetupMfaStartScreen = (props: SetupMfaStartScreenProps) => {
  const { availableMethods, goToStep } = props;
  const card = useCardState();

  return (
    <Card.Root>
      <Card.Content sx={t => ({ padding: t.space.$none })}>
        <Header.Root
          showLogo
          sx={t => ({
            paddingTop: t.space.$8,
            paddingLeft: t.space.$8,
            paddingRight: t.space.$8,
          })}
        >
          <Header.Title localizationKey={localizationKeys('taskSetupMfa.start.title')} />
          <Header.Subtitle localizationKey={localizationKeys('taskSetupMfa.start.subtitle')} />
        </Header.Root>
        <Card.Alert>{card.error}</Card.Alert>
        <Actions
          role='menu'
          elementDescriptor={descriptors.taskSetupMfaMethodSelectionItems}
          sx={t => ({
            borderTopWidth: t.borderWidths.$normal,
            borderTopStyle: t.borderStyles.$solid,
            borderTopColor: t.colors.$borderAlpha100,
          })}
        >
          {availableMethods.map(method => {
            const { icon, label } = getMethodIconAndLabel(method);

            if (!icon || !label) {
              return null;
            }

            return (
              <PreviewButton
                elementDescriptor={descriptors.taskSetupMfaMethodSelectionItem}
                hoverAsFocus
                block
                key={method}
                onClick={() => {
                  goToStep(MFA_METHODS_TO_STEP[method as keyof typeof MFA_METHODS_TO_STEP]);
                }}
              >
                <Flex sx={t => ({ gap: t.space.$2, alignItems: 'center' })}>
                  <Flex
                    sx={t => ({
                      borderRadius: t.radii.$circle,
                      borderWidth: t.borderWidths.$normal,
                      borderStyle: t.borderStyles.$solid,
                      borderColor: t.colors.$avatarBorder,
                      padding: t.space.$2,
                      backgroundColor: t.colors.$neutralAlpha50,
                    })}
                  >
                    {icon}
                  </Flex>
                  <Text
                    variant='buttonLarge'
                    localizationKey={label}
                  />
                </Flex>
              </PreviewButton>
            );
          })}
        </Actions>
      </Card.Content>

      <Card.Footer>
        <SharedFooterActionForSignOut />
      </Card.Footer>
    </Card.Root>
  );
};
