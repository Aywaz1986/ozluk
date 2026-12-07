using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace OzlukDemo;

public class MainForm : Form
{
    private const string Host = "app.local";
    private readonly WebView2 _wv = new() { Dock = DockStyle.Fill };
    private readonly Label _lbl = new()
    {
        Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleCenter,
        Font = new Font("Segoe UI", 12f), Text = "Başlatılıyor...", BackColor = Color.White,
    };
    private Bridge? _bridge;

    public MainForm()
    {
        Text = $"Özlük – SQL Server Kanıt Çalışması · {AppInfo.Version}";
        Width = 1280;
        Height = 820;
        StartPosition = FormStartPosition.CenterScreen;
        // Pencere/görev çubuğu simgesi exe'nin kendi simgesidir (ApplicationIcon); alınamazsa varsayılan kalır
        try { if (Environment.ProcessPath is { } yol) Icon = Icon.ExtractAssociatedIcon(yol); } catch (Exception) { /* simge yoksa varsayılan */ }
        Controls.Add(_wv);
        Controls.Add(_lbl);
        _lbl.BringToFront();
        Load += async (_, _) => await InitAsync();
    }

    private async Task InitAsync()
    {
        try
        {
            var loc = await Task.Run(() =>
                WebViewLocator.Locate(m => BeginInvoke((Action)(() => _lbl.Text = m))));
            if (loc.Source == "Yok")
            {
                MessageBox.Show(
                    "WebView2 çalışma zamanı bulunamadı.\n\n" +
                    "Sistemde kurulu değil ve uygulama klasöründe 'WebView2Runtime' (sabit sürüm) klasörü yok.\n" +
                    "README.md içindeki 'Sabit sürüm ekleme' adımına bakın.",
                    Text, MessageBoxButtons.OK, MessageBoxIcon.Error);
                Close();
                return;
            }

            // Kullanıcı verisi yazılabilir bir yerde olmalı (sabit sürüm klasörü salt okunur olabilir)
            var userData = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "OzlukDemo", "WebView2");
            Directory.CreateDirectory(userData);

            var env = await CoreWebView2Environment.CreateAsync(loc.Folder, userData);
            await _wv.EnsureCoreWebView2Async(env);

            var core = _wv.CoreWebView2;
            var www = UiHost.EnsureExtracted();   // arayüz exe içinden açılır
            core.SetVirtualHostNameToFolderMapping(Host, www, CoreWebView2HostResourceAccessKind.Allow);

            // Güvenlik: yalnızca kendi sayfamıza gidilebilir
            core.NavigationStarting += (_, e) =>
            {
                if (e.Uri.StartsWith($"https://{Host}/", StringComparison.OrdinalIgnoreCase)) return;
                e.Cancel = true;
                HarictenAc(e.Uri);   // mailto: uyarısız varsayılan e-posta uygulamasında açılır
            };
            // Dosya indirme (.eml, Excel formu vb.) onay kutusu/akış paneli olmadan İndirilenler klasörüne sessizce kaydedilir;
            // .eml taslağı bitince doğrudan açılır.
            core.DownloadStarting += (_, e) =>
            {
                e.Handled = true;
                var ad = Path.GetFileName(e.ResultFilePath);
                if (string.IsNullOrWhiteSpace(ad)) ad = "Ozluk-indirme";
                var hedef = BenzersizYol(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "Downloads"), ad);
                e.ResultFilePath = hedef;
                var op = e.DownloadOperation;
                op.StateChanged += (_, _) =>
                {
                    if (op.State == CoreWebView2DownloadState.Completed && hedef.EndsWith(".eml", StringComparison.OrdinalIgnoreCase))
                        BeginInvoke(() => DosyaAc(hedef));
                };
            };
            // Harici bağlantı (mailto:) için tarayıcının "uygulama açılsın mı?" sorusu gösterilmez
            // Eski WebView2 çalışma zamanlarında bu olay yoktur (başlatmayı çökertir); varsa kullanılır, yoksa NavigationStarting yeter.
            try
            {
                core.LaunchingExternalUriScheme += (_, e) =>
                {
                    e.Cancel = true;
                    HarictenAc(e.Uri);
                };
            }
            catch (Exception) { /* eski çalışma zamanı */ }
            core.NewWindowRequested += (_, e) => e.Handled = true;
            // Bilgisayar yazı tiplerini okuma izni sorulmadan verilir (yanlışlıkla "Engelle" seçilirse geri alınamıyordu)
            core.PermissionRequested += (_, e) =>
            {
                if (e.PermissionKind == CoreWebView2PermissionKind.LocalFonts)
                {
                    e.State = CoreWebView2PermissionState.Allow;
                    e.SavesInProfile = false;
                    e.Handled = true;
                }
            };
            core.Settings.AreDevToolsEnabled = true;   // demo için açık; üretimde kapatılır
            core.Settings.AreDefaultContextMenusEnabled = false;

            var reg = new CommandRegistry();
            SystemCommands.Register(reg);
            DemoSqlCommands.Register(reg);
            SchemaCommands.Register(reg);
            KimlikCommands.Register(reg);
            PersonelCommands.Register(reg);
            SatCommands.Register(reg);
            SaglikCommands.Register(reg);
            var state = new AppState(loc);
            var zoomDosya = Path.Combine(userData, "zoom.txt");
            _wv.ZoomFactor = ZoomAyar.Oku(zoomDosya);
            state.ZoomOku = () => (double)Invoke((Func<double>)(() => _wv.ZoomFactor));
            state.ZoomYaz = f => (double)Invoke((Func<double>)(() => { _wv.ZoomFactor = ZoomAyar.Sinirla(f); ZoomAyar.Yaz(zoomDosya, _wv.ZoomFactor); return _wv.ZoomFactor; }));
            // Ctrl + fare tekerleği / Ctrl +,- ile yapılan yakınlaştırma da hatırlansın
            var zt = new System.Windows.Forms.Timer { Interval = 2000 };
            var son = _wv.ZoomFactor;
            state.ZoomKisisel = () => ZoomAyar.KisiselVar(zoomDosya);
            state.ZoomUygula = f => (double)Invoke((Func<double>)(() => { _wv.ZoomFactor = ZoomAyar.Sinirla(f); son = _wv.ZoomFactor; return _wv.ZoomFactor; }));
            state.ZoomSifirla = f => (double)Invoke((Func<double>)(() => { ZoomAyar.Sil(zoomDosya); _wv.ZoomFactor = ZoomAyar.Sinirla(f); son = _wv.ZoomFactor; return _wv.ZoomFactor; }));
            zt.Tick += (_, _) => { var z = _wv.ZoomFactor; if (Math.Abs(z - son) > 0.001) { son = z; ZoomAyar.Yaz(zoomDosya, z); } };
            zt.Start();
            _bridge = new Bridge(core, state, reg);
            core.WebMessageReceived += async (_, e) =>
            {
                // Yalnızca kendi sayfamızdan gelen mesajlar işlenir
                if (!e.Source.StartsWith($"https://{Host}/", StringComparison.OrdinalIgnoreCase)) return;
                await _bridge.HandleAsync(e.WebMessageAsJson);
            };

            // Normalde gerçek arayüz; "OzlukDemo.exe --sqltest" ile SQL sınama sayfası
            var sayfa = Environment.GetCommandLineArgs().Any(x => x.Equals("--sqltest", StringComparison.OrdinalIgnoreCase))
                ? "sqltest.html" : "index.html";
            core.Navigate($"https://{Host}/{sayfa}");
            _lbl.Visible = false;
        }
        catch (Exception ex)
        {
            MessageBox.Show("Başlatma hatası:\n\n" + ex, Text, MessageBoxButtons.OK, MessageBoxIcon.Error);
            Close();
        }
    }

    private DateTime _sonHarici = DateTime.MinValue;
    private string _sonHariciUri = "";

    /// <summary>Yalnızca mailto: bağlantısı varsayılan e-posta uygulamasında açılır (aynı bağlantı iki olaydan gelirse tek açılış).</summary>
    private void HarictenAc(string uri)
    {
        if (string.IsNullOrEmpty(uri) || uri.Length > 8000 || !uri.StartsWith("mailto:", StringComparison.OrdinalIgnoreCase)) return;
        if (uri == _sonHariciUri && (DateTime.Now - _sonHarici).TotalSeconds < 2) return;
        _sonHariciUri = uri; _sonHarici = DateTime.Now;
        BeginInvoke(() => DosyaAc(uri));
    }

    private static void DosyaAc(string yol)
    {
        try { System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(yol) { UseShellExecute = true }); }
        catch { /* ilişkili uygulama yoksa sessizce geçilir; dosya İndirilenler'de durur */ }
    }

    private static string BenzersizYol(string klasor, string ad)
    {
        Directory.CreateDirectory(klasor);
        var yol = Path.Combine(klasor, ad);
        var kok = Path.GetFileNameWithoutExtension(ad); var uz = Path.GetExtension(ad);
        for (var i = 2; File.Exists(yol); i++) yol = Path.Combine(klasor, $"{kok} ({i}){uz}");
        return yol;
    }
}
