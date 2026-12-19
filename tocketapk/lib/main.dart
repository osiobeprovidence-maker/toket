import 'dart:convert';

import 'package:flutter/material.dart';

import 'backend.dart';
import 'ui.dart';
import 'wallet_home.dart';

void main() => runApp(const TocketApp());

class TocketApp extends StatefulWidget {
  const TocketApp({super.key});
  @override
  State<TocketApp> createState() => _TocketAppState();
}

class _TocketAppState extends State<TocketApp> {
  final backend = Backend();
  bool loading = true, signedIn = false, use24 = false;
  ThemeMode mode = ThemeMode.system;
  @override
  void initState() {
    super.initState();
    restore();
  }

  Future<void> restore() async {
    try {
      final raw = await Backend.channel.invokeMethod<String>('loadPreferences');
      if (raw != null) {
        final prefs = jsonDecode(raw);
        mode = ThemeMode.values.firstWhere(
          (m) => m.name == prefs['theme'],
          orElse: () => ThemeMode.system,
        );
        use24 = prefs['use24'] == true;
      }
    } catch (_) {}
    final ok = await backend.restore();
    if (mounted)
      setState(() {
        signedIn = ok;
        loading = false;
      });
  }

  void savePreferences() {
    Backend.channel
        .invokeMethod(
          'savePreferences',
          jsonEncode({'theme': mode.name, 'use24': use24}),
        )
        .catchError((_) => null);
  }

  ThemeData theme(Brightness brightness) => ThemeData(
    useMaterial3: true,
    colorScheme: ColorScheme.fromSeed(
      seedColor: blue,
      brightness: brightness,
      surface: brightness == Brightness.dark
          ? const Color(0xff0a0b0e)
          : const Color(0xfffafafa),
    ),
    scaffoldBackgroundColor: brightness == Brightness.dark
        ? const Color(0xff0a0b0e)
        : const Color(0xfffafafa),
    appBarTheme: const AppBarTheme(
      centerTitle: false,
      scrolledUnderElevation: 0,
    ),
    inputDecorationTheme: const InputDecorationTheme(
      border: OutlineInputBorder(),
    ),
  );
  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'Tocket',
    debugShowCheckedModeBanner: false,
    theme: theme(Brightness.light),
    darkTheme: theme(Brightness.dark),
    themeMode: mode,
    home: loading
        ? const Scaffold(body: Center(child: CircularProgressIndicator()))
        : signedIn
        ? WalletHome(
            backend: backend,
            mode: mode,
            use24: use24,
            onTheme: (m) {
              setState(() => mode = m);
              savePreferences();
            },
            onTime: (v) {
              setState(() => use24 = v);
              savePreferences();
            },
            onLogout: () => setState(() => signedIn = false),
          )
        : AuthScreen(
            backend: backend,
            onSignedIn: () => setState(() => signedIn = true),
          ),
  );
}

class AuthScreen extends StatefulWidget {
  final Backend backend;
  final VoidCallback onSignedIn;
  const AuthScreen({
    super.key,
    required this.backend,
    required this.onSignedIn,
  });
  @override
  State<AuthScreen> createState() => _AuthScreenState();
}

class _AuthScreenState extends State<AuthScreen> {
  final email = TextEditingController(), password = TextEditingController();
  bool create = false, busy = false;
  String error = '';
  @override
  void dispose() {
    email.dispose();
    password.dispose();
    super.dispose();
  }

  Future<void> submit() async {
    if (busy) return;
    setState(() {
      busy = true;
      error = '';
    });
    try {
      await widget.backend.signIn(
        email.text.trim(),
        password.text,
        create: create,
      );
      if (mounted) widget.onSignedIn();
    } catch (e) {
      if (mounted) setState(() => error = errorText(e));
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> google() async {
    setState(() {
      busy = true;
      error = '';
    });
    try {
      await widget.backend.signInGoogle();
      if (mounted) widget.onSignedIn();
    } catch (e) {
      if (mounted) setState(() => error = errorText(e));
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> reset() async {
    final address = email.text.trim();
    if (!address.contains('@')) {
      setState(() => error = 'Enter your email address first.');
      return;
    }
    setState(() {
      busy = true;
      error = '';
    });
    try {
      await widget.backend.resetPassword(address);
      if (mounted)
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text(
              'If this email has an account, a reset link has been sent.',
            ),
          ),
        );
    } catch (e) {
      if (mounted) setState(() => error = errorText(e));
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    body: SafeArea(
      child: Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 420),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Icon(
                  Icons.confirmation_number_outlined,
                  size: 48,
                  color: blue,
                ),
                const SizedBox(height: 12),
                const Text(
                  'tocket',
                  textAlign: TextAlign.center,
                  style: TextStyle(fontSize: 38, fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 8),
                Text(
                  create ? 'Create your account' : 'Sign in to your wallet',
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 28),
                OutlinedButton.icon(
                  onPressed: busy ? null : google,
                  icon: const Icon(Icons.login),
                  label: const Text('Continue with Google'),
                ),
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: 12),
                  child: Text('or use email', textAlign: TextAlign.center),
                ),
                TextField(
                  controller: email,
                  keyboardType: TextInputType.emailAddress,
                  autofillHints: const [AutofillHints.email],
                  decoration: const InputDecoration(labelText: 'Email'),
                ),
                const SizedBox(height: 14),
                TextField(
                  controller: password,
                  obscureText: true,
                  autofillHints: const [AutofillHints.password],
                  onSubmitted: (_) => submit(),
                  decoration: const InputDecoration(labelText: 'Password'),
                ),
                if (error.isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.only(top: 12),
                    child: Text(
                      error,
                      style: const TextStyle(color: Colors.redAccent),
                    ),
                  ),
                const SizedBox(height: 18),
                FilledButton(
                  onPressed: busy ? null : submit,
                  child: Padding(
                    padding: const EdgeInsets.all(12),
                    child: Text(
                      busy
                          ? 'Please wait…'
                          : create
                          ? 'Create account'
                          : 'Sign in',
                    ),
                  ),
                ),
                if (!create)
                  TextButton(
                    onPressed: busy ? null : reset,
                    child: const Text('Forgot password?'),
                  ),
                TextButton(
                  onPressed: busy
                      ? null
                      : () => setState(() {
                          create = !create;
                          error = '';
                        }),
                  child: Text(
                    create
                        ? 'Already have an account? Sign in'
                        : 'Create an account',
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    ),
  );
}
