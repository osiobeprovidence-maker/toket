import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'backend.dart';

void main() => runApp(const TocketApp());

const ink = Color(0xff101319);
const blue = Color(0xff2563eb);
String errorText(Object e) => e.toString().replaceFirst('Exception: ', '').replaceAll('_', ' ');
String dateString(DateTime d) => '${d.year}-${d.month.toString().padLeft(2,'0')}-${d.day.toString().padLeft(2,'0')}';

class TocketApp extends StatefulWidget {
  const TocketApp({super.key});
  @override State<TocketApp> createState() => _TocketAppState();
}
class _TocketAppState extends State<TocketApp> {
  final backend = Backend();
  bool loading = true, signedIn = false;
  @override void initState() { super.initState(); restore(); }
  Future<void> restore() async {
    final ok = await backend.restore();
    if (mounted) setState(() { signedIn = ok; loading = false; });
  }
  @override Widget build(BuildContext context) => MaterialApp(
    title: 'Tocket', debugShowCheckedModeBanner: false,
    theme: ThemeData(colorScheme: ColorScheme.fromSeed(seedColor: blue, brightness: Brightness.dark, surface: ink), useMaterial3: true,
      scaffoldBackgroundColor: ink, inputDecorationTheme: const InputDecorationTheme(border: OutlineInputBorder())),
    home: loading ? const Scaffold(body: Center(child: CircularProgressIndicator())) :
      signedIn ? WalletHome(backend: backend, onLogout: () => setState(() => signedIn = false)) :
      AuthScreen(backend: backend, onSignedIn: () => setState(() => signedIn = true)),
  );
}

class AuthScreen extends StatefulWidget {
  final Backend backend; final VoidCallback onSignedIn;
  const AuthScreen({super.key, required this.backend, required this.onSignedIn});
  @override State<AuthScreen> createState() => _AuthScreenState();
}
class _AuthScreenState extends State<AuthScreen> {
  final email = TextEditingController(), password = TextEditingController();
  bool create = false, busy = false;
  String error = '';
  @override void dispose() { email.dispose(); password.dispose(); super.dispose(); }
  Future<void> submit() async {
    if (busy) return;
    setState(() { busy = true; error = ''; });
    try {
      await widget.backend.signIn(email.text.trim(), password.text, create: create);
      if (mounted) widget.onSignedIn();
    } catch (e) { if (mounted) setState(() => error = errorText(e)); }
    finally { if (mounted) setState(() => busy = false); }
  }
  Future<void> google() async {
    setState(() { busy = true; error = ''; });
    try { await widget.backend.signInGoogle(); if (mounted) widget.onSignedIn(); }
    catch (e) { if (mounted) setState(() => error = errorText(e)); }
    finally { if (mounted) setState(() => busy = false); }
  }
  Future<void> reset() async {
    final address = email.text.trim();
    if (!address.contains('@')) { setState(() => error = 'Enter your email address first.'); return; }
    setState(() { busy = true; error = ''; });
    try { await widget.backend.resetPassword(address); if (mounted) ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('If this email has an account, a reset link has been sent.'))); }
    catch (e) { if (mounted) setState(() => error = errorText(e)); }
    finally { if (mounted) setState(() => busy = false); }
  }
  @override Widget build(BuildContext context) => Scaffold(body: SafeArea(child: Center(
    child: SingleChildScrollView(padding: const EdgeInsets.all(24), child: ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: 420), child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        const Icon(Icons.confirmation_number_outlined, size: 48, color: blue),
        const SizedBox(height: 12), const Text('tocket', textAlign: TextAlign.center, style: TextStyle(fontSize: 38, fontWeight: FontWeight.bold)),
        const SizedBox(height: 8), Text(create ? 'Create your account' : 'Sign in to your wallet', textAlign: TextAlign.center),
        const SizedBox(height: 28),
        OutlinedButton.icon(onPressed: busy ? null : google, icon: const Icon(Icons.login), label: const Text('Continue with Google')),
        const Padding(padding: EdgeInsets.symmetric(vertical: 12), child: Text('or use email', textAlign: TextAlign.center)),
        TextField(controller: email, keyboardType: TextInputType.emailAddress, autofillHints: const [AutofillHints.email], decoration: const InputDecoration(labelText: 'Email')),
        const SizedBox(height: 14),
        TextField(controller: password, obscureText: true, autofillHints: const [AutofillHints.password], onSubmitted: (_) => submit(), decoration: const InputDecoration(labelText: 'Password')),
        if (error.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 12), child: Text(error, style: const TextStyle(color: Colors.redAccent))),
        const SizedBox(height: 18), FilledButton(onPressed: busy ? null : submit, child: Padding(padding: const EdgeInsets.all(12), child: Text(busy ? 'Please wait…' : create ? 'Create account' : 'Sign in'))),
        if (!create) TextButton(onPressed: busy ? null : reset, child: const Text('Forgot password?')),
        TextButton(onPressed: busy ? null : () => setState(() { create = !create; error = ''; }), child: Text(create ? 'Already have an account? Sign in' : 'Create an account')),
      ]),
    )),
  )));
}

class WalletHome extends StatefulWidget {
  final Backend backend; final VoidCallback onLogout;
  const WalletHome({super.key, required this.backend, required this.onLogout});
  @override State<WalletHome> createState() => _WalletHomeState();
}
class _WalletHomeState extends State<WalletHome> {
  int tab = 0;
  bool loading = true, admin = false;
  String error = '';
  List<dynamic> tickets = [], notices = [];
  Map<String,dynamic> access = {}, dashboard = {};
  Backend get api => widget.backend;
  @override void initState() { super.initState(); load(); }
  Future<void> load() async {
    try {
      final results = await Future.wait([
        api.call('wallet:list', {}), api.call('notifications:list', {}), api.call('admin:access', {}),
      ]);
      if (!mounted) return;
      setState(() {
        tickets = List<dynamic>.from(results[0]?['tickets'] ?? []);
        notices = List<dynamic>.from(results[1] ?? []);
        access = Map<String,dynamic>.from(results[2] ?? {});
        admin = access['isSuperAdmin'] == true;
        loading = false; error = '';
      });
    } catch (e) { if (mounted) setState(() { loading = false; error = errorText(e); }); }
  }
  Future<void> run(Future<void> Function() action) async {
    try { await action(); } catch(e) { if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(errorText(e)))); }
  }
  Future<void> openAdmin() => run(() async {
    await api.call('admin:enter', {}, mutation:true);
    final d = await api.call('admin:dashboard', {});
    if (mounted) setState(() { dashboard = Map<String,dynamic>.from(d); tab = 3; });
  });
  Future<void> logout() => run(() async { await api.signOut(); widget.onLogout(); });
  Future<void> verify() => run(() async {
    await api.verifyEmail();
    if (mounted) ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Verification email sent. Sign in again after verifying.')));
  });
  Future<void> removeTicket(Map<String,dynamic> t) => run(() async {
    final confirm = await showDialog<bool>(context: context, builder: (c) => AlertDialog(title: const Text('Remove ticket?'), content: Text(t['eventName']), actions: [
      TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Cancel')),
      FilledButton(onPressed: () => Navigator.pop(c, true), child: const Text('Remove')),
    ]));
    if (confirm != true) return;
    await api.call('wallet:remove', {'subject':api.uid, 'ticketId':t['id']}, mutation:true);
    if (mounted) Navigator.of(context).pop();
    await load();
  });
  Future<void> showFile(Map<String,dynamic> t) => run(() async {
    final file = t['originalFile'];
    if (file == null || file['storageId'] == null) return;
    final bytes = await api.fileBytes(file['storageId']);
    if (!mounted) return;
    await showDialog<void>(context: context, builder: (c) => AlertDialog(
      title: Text(file['name'] ?? 'Original ticket'),
      content: file['mimeType'].toString().startsWith('image/') ? Image.memory(bytes, fit: BoxFit.contain) : const Text('This attachment is a PDF.'),
      actions: [TextButton(onPressed: () => Navigator.pop(c), child: const Text('Close'))],
    ));
  });
  Future<void> details(Map<String,dynamic> t) async {
    await showModalBottomSheet<void>(context: context, isScrollControlled: true, builder: (c) => SafeArea(child: Padding(
      padding: const EdgeInsets.all(24), child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(t['eventName'] ?? 'Ticket', style: Theme.of(c).textTheme.headlineSmall),
        const SizedBox(height: 16),
        Text('${t['eventDate']}  ·  ${t['eventTime']}'),
        Text('${t['venue']}, ${t['city']}'),
        Text('${t['ticketType']}  ·  ${t['ticketHolder']}'),
        const SizedBox(height: 10), Text('Reference: ${t['bookingReference']}'),
        if (t['originalFile']?['storageId'] != null) TextButton(onPressed: () => showFile(t), child: const Text('View original')),
        TextButton(onPressed: () => removeTicket(t), child: const Text('Remove ticket')),
        TextButton(onPressed: () => Navigator.pop(c), child: const Text('Close')),
      ]),
    )));
  }
  Future<void> addTicket() async {
    final saved = await Navigator.of(context).push<bool>(MaterialPageRoute(builder: (_) => AddTicket(backend: api)));
    if (saved == true) await load();
  }
  Widget wallet() {
    final sorted = [...tickets]..sort((a,b) => (a['eventDate'] ?? '').toString().compareTo((b['eventDate'] ?? '').toString()));
    return Scaffold(
      backgroundColor: Colors.transparent,
      body: RefreshIndicator(onRefresh: load, child: ListView(padding: const EdgeInsets.all(18), children: [
        Text('Your tickets', style: Theme.of(context).textTheme.headlineMedium),
        const SizedBox(height: 4), const Text('Your saved events, in one pocket.'),
        const SizedBox(height: 20),
        if (sorted.isEmpty) const Padding(padding: EdgeInsets.symmetric(vertical: 32), child: Text('No tickets yet. Add your first ticket.')),
        for (final raw in sorted)
          Card(margin: const EdgeInsets.only(bottom: 12), child: ListTile(
            contentPadding: const EdgeInsets.all(16),
            leading: const CircleAvatar(child: Icon(Icons.confirmation_number_outlined)),
            title: Text(raw['eventName'] ?? 'Ticket', style: const TextStyle(fontWeight: FontWeight.bold)),
            subtitle: Text('${raw['eventDate']}  ·  ${raw['eventTime']}\n${raw['venue']}, ${raw['city']}\n${raw['ticketType']}'),
            isThreeLine: true, trailing: const Icon(Icons.chevron_right),
            onTap: () => details(Map<String,dynamic>.from(raw)),
          )),
      ])),
      floatingActionButton: FloatingActionButton.extended(onPressed: addTicket, icon: const Icon(Icons.add), label: const Text('Add ticket')),
    );
  }
  Widget inbox() => RefreshIndicator(onRefresh: load, child: ListView(padding: const EdgeInsets.all(18), children: [
    Text('Notification inbox', style: Theme.of(context).textTheme.headlineMedium),
    const SizedBox(height: 12), if (notices.isEmpty) const Text('Your event reminders will appear here.'),
    for (final n in notices) Card(child: ListTile(
      leading: Icon(n['read'] == true ? Icons.notifications_none : Icons.notifications_active, color: blue),
      title: Text(n['title']), subtitle: Text('${n['body']}\n${n['eventDate']}'),
      onTap: () => run(() async { await api.call('notifications:read', {'id':n['_id']}, mutation:true); await load(); }),
    )),
  ]));
  Widget profile() => ListView(padding: const EdgeInsets.all(20), children: [
    Text('Profile', style: Theme.of(context).textTheme.headlineMedium),
    const SizedBox(height: 20), Text(api.email ?? '', style: Theme.of(context).textTheme.titleMedium),
    if (access['needsVerification'] == true) ...[
      const SizedBox(height: 12), const Text('Verify your email to access the admin console.'),
      OutlinedButton(onPressed: verify, child: const Text('Send verification email')),
    ],
    if (admin) ...[const SizedBox(height: 16), FilledButton.icon(onPressed: openAdmin, icon: const Icon(Icons.admin_panel_settings), label: const Text('Open super admin console'))],
    const SizedBox(height: 20), OutlinedButton.icon(onPressed: logout, icon: const Icon(Icons.logout), label: const Text('Sign out')),
  ]);
  Widget adminView() {
    final members = List<dynamic>.from(dashboard['members'] ?? []);
    final files = List<dynamic>.from(dashboard['files'] ?? []);
    final visits = List<dynamic>.from(dashboard['visits'] ?? []);
    return ListView(padding: const EdgeInsets.all(20), children: [
      Text('Super admin', style: Theme.of(context).textTheme.headlineMedium),
      const SizedBox(height: 12), Text('${members.length} tracked users  ·  ${files.length} profile pictures'),
      if (dashboard['limited'] == true) const Text('Totals are limited to 1,000 records.'),
      const SizedBox(height: 20), const Text('Users', style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold)),
      for (final m in members) ListTile(title: Text(m['name']?.toString().isNotEmpty == true ? m['name'] : m['email']), subtitle: Text(m['email'] ?? '')),
      const SizedBox(height: 20), const Text('Recent admin visits', style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold)),
      for (final v in visits) ListTile(title: Text(v['email'] ?? ''), subtitle: Text(DateTime.fromMillisecondsSinceEpoch(v['at']).toLocal().toString())),
    ]);
  }
  @override Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('tocket', style: TextStyle(fontWeight: FontWeight.bold)), actions: [
      IconButton(tooltip: 'Notifications', onPressed: () => setState(() => tab = 1), icon: Badge(isLabelVisible: notices.any((n) => n['read'] != true), child: const Icon(Icons.notifications_outlined))),
      IconButton(tooltip: 'Profile', onPressed: () => setState(() => tab = 2), icon: const Icon(Icons.account_circle_outlined)),
    ]),
    body: loading ? const Center(child: CircularProgressIndicator()) : error.isNotEmpty ? Center(child: Column(mainAxisSize: MainAxisSize.min, children: [
      Text(error), TextButton(onPressed: load, child: const Text('Retry')),
    ])) : tab == 0 ? wallet() : tab == 1 ? inbox() : tab == 2 ? profile() : adminView(),
    bottomNavigationBar: NavigationBar(selectedIndex: tab == 3 ? 2 : tab, onDestinationSelected: (i) => setState(() => tab = i), destinations: const [
      NavigationDestination(icon: Icon(Icons.confirmation_number_outlined), label: 'Wallet'),
      NavigationDestination(icon: Icon(Icons.inbox_outlined), label: 'Inbox'),
      NavigationDestination(icon: Icon(Icons.person_outline), label: 'Profile'),
    ]),
  );
}

class AddTicket extends StatefulWidget {
  final Backend backend;
  const AddTicket({super.key, required this.backend});
  @override State<AddTicket> createState() => _AddTicketState();
}
class _AddTicketState extends State<AddTicket> {
  final form = GlobalKey<FormState>();
  final event = TextEditingController(), venue = TextEditingController(), city = TextEditingController(),
    type = TextEditingController(), holder = TextEditingController(), reference = TextEditingController();
  DateTime? date; TimeOfDay? time;
  Map<String,dynamic>? file;
  bool busy = false;
  String error = '';
  @override void initState() { super.initState(); holder.text = widget.backend.name ?? ''; }
  @override void dispose() { for (final c in [event, venue, city, type, holder, reference]) { c.dispose(); } super.dispose(); }
  Widget field(TextEditingController c, String label) => Padding(padding: const EdgeInsets.only(bottom: 12), child: TextFormField(
    controller: c, decoration: InputDecoration(labelText: label), validator: (v) => v == null || v.trim().isEmpty ? 'Enter $label' : null,
  ));
  Future<void> pick() async {
    try {
      final f = await widget.backend.pickFile();
      if (mounted && f != null) setState(() => file = f);
    } catch(e) { if (mounted) setState(() => error = errorText(e)); }
  }
  Future<void> save() async {
    if (!form.currentState!.validate() || date == null || time == null) {
      setState(() => error = 'Choose an event date and time.'); return;
    }
    setState(() { busy = true; error = ''; });
    try {
      final now = DateTime.now().toUtc().toIso8601String();
      final t = time!;
      final details = <String,dynamic>{
        'id':'tkt-${DateTime.now().microsecondsSinceEpoch}', 'eventName':event.text.trim(),
        'eventDate':dateString(date!), 'eventTime':'${t.hour.toString().padLeft(2,'0')}:${t.minute.toString().padLeft(2,'0')}',
        'venue':venue.text.trim(), 'city':city.text.trim(), 'ticketType':type.text.trim(),
        'ticketHolder':holder.text.trim(), 'bookingReference':reference.text.trim(),
        'attended':false, 'isSample':false, 'createdAt':now, 'updatedAt':now,
      };
      await widget.backend.saveTicket(details, file);
      if (mounted) Navigator.pop(context, true);
    } catch(e) { if (mounted) setState(() => error = errorText(e)); }
    finally { if (mounted) setState(() => busy = false); }
  }
  @override Widget build(BuildContext context) => Scaffold(appBar: AppBar(title: const Text('Add ticket')), body: Form(key: form,
    child: ListView(padding: const EdgeInsets.all(20), children: [
      OutlinedButton.icon(onPressed: busy ? null : pick, icon: const Icon(Icons.attach_file), label: Text(file?['name'] ?? 'Attach image or PDF')),
      const SizedBox(height: 14), field(event, 'Event name'),
      OutlinedButton(onPressed: () async {
        final d = await showDatePicker(context: context, initialDate: date ?? DateTime.now(), firstDate: DateTime(2000), lastDate: DateTime(2100));
        if (mounted && d != null) setState(() => date = d);
      }, child: Text(date == null ? 'Choose event date' : dateString(date!))),
      OutlinedButton(onPressed: () async {
        final t = await showTimePicker(context: context, initialTime: time ?? TimeOfDay.now());
        if (mounted && t != null) setState(() => time = t);
      }, child: Text(time == null ? 'Choose event time' : time!.format(context))),
      const SizedBox(height: 12), field(venue, 'Venue'), field(city, 'City'), field(type, 'Ticket type'), field(holder, 'Ticket holder'), field(reference, 'Booking reference'),
      if (error.isNotEmpty) Text(error, style: const TextStyle(color: Colors.redAccent)),
      const SizedBox(height: 12), FilledButton(onPressed: busy ? null : save, child: Text(busy ? 'Saving…' : 'Save to wallet')),
    ])));
}
