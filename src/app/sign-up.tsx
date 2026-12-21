import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View, type TextInputInstance } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { FormError } from '@/components/form-error';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { authErrorMessage } from '@/data/firebase-errors';
import { useSession } from '@/data/session';

export default function SignUpScreen() {
  const { t } = useTranslation();
  const { signUp } = useSession();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!name.trim()) return setError(t('profileEdit.enterName'));
    if (!email.trim()) return setError(t('errors.auth.missingEmail'));
    if (!password) return setError(t('auth.choosePassword'));
    setError(null);
    setBusy(true);
    try {
      // On success the root layout moves on to "Create or join a family".
      await signUp(name.trim(), email, password);
    } catch (e) {
      setError(authErrorMessage(e));
      setBusy(false);
    }
  };

  // The keyboard's Next goes Name → Email → Password; Go on Password creates the account.
  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);

  return (
    <Screen large title={t('auth.createAccount')} subtitle={t('auth.signUpSubtitle')}>
      <Card style={styles.form}>
        <TextField
          label={t('auth.yourName')}
          value={name}
          onChangeText={setName}
          placeholder={t('auth.namePlaceholder')}
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          next={emailRef}
        />
        <TextField
          ref={emailRef}
          label={t('auth.email')}
          value={email}
          onChangeText={setEmail}
          placeholder="name@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          next={passwordRef}
        />
        <TextField
          ref={passwordRef}
          label={t('auth.password')}
          hint={t('auth.passwordHint', { count: 6 })}
          secret
          value={password}
          onChangeText={setPassword}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="go"
          onSubmitEditing={submit}
        />

        <FormError message={error} />

        <Button label={t('auth.createAccountButton')} onPress={submit} loading={busy} />
      </Card>

      <View style={styles.switch}>
        <ThemedText themeColor="textSecondary">{t('auth.haveAccount')}</ThemedText>
        <Button label={t('auth.logIn')} variant="secondary" onPress={() => router.replace('/sign-in')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: Spacing.three,
  },
  switch: {
    marginTop: Spacing.four,
    gap: Spacing.two,
  },
});
