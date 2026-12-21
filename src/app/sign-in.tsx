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

export default function SignInScreen() {
  const { t } = useTranslation();
  const { signIn } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!email.trim()) return setError(t('errors.auth.missingEmail'));
    if (!password) return setError(t('errors.auth.missingPassword'));
    setError(null);
    setBusy(true);
    try {
      // On success the root layout swaps this screen for the app.
      await signIn(email, password);
    } catch (e) {
      setError(authErrorMessage(e));
      setBusy(false);
    }
  };

  // The keyboard's Next goes from Email to Password; Go on Password logs in.
  const passwordRef = useRef<TextInputInstance>(null);

  return (
    <Screen large title={t('auth.logIn')} subtitle={t('auth.signInSubtitle')}>
      <Card style={styles.form}>
        <TextField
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
          secret
          value={password}
          onChangeText={setPassword}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={submit}
        />

        <FormError message={error} />

        <Button label={t('auth.logIn')} onPress={submit} loading={busy} />
      </Card>

      <View style={styles.switch}>
        <ThemedText themeColor="textSecondary">{t('auth.newToDosely')}</ThemedText>
        <Button
          label={t('auth.createAccount')}
          variant="secondary"
          onPress={() => router.replace('/sign-up')}
        />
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
