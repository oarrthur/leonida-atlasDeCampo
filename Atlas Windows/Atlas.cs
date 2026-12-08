using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Leonida {
    public class Viewport { public double x, y, w, h; }
    public class MapRequest {
        public string action, marker, title, kind;
        public double[][] points;
        public string[] labels;
        public Viewport bounds;
    }
    sealed class AtlasWindow : Form {
        readonly WebView2 atlas = new WebView2();
        readonly WebView2 webMap = new WebView2();
        readonly JavaScriptSerializer json = new JavaScriptSerializer();
        readonly string html = Path.GetFullPath(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "..", "Atlas de Leonida.html"));
        readonly string focusProgram = File.ReadAllText(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "mapa-gtabase.js"));
        CoreWebView2Environment environment;
        Task remoteSetup;
        MapRequest current;
        int revision;
        bool suspended, liveReady;
        internal AtlasWindow() {
            Text = "Leônidas";
            ClientSize = new Size(1250, 820);
            MinimumSize = new Size(520, 440);
            StartPosition = FormStartPosition.CenterScreen;
            AutoScaleMode = AutoScaleMode.Dpi;
            BackColor = Color.FromArgb(16,21,23);
            atlas.Dock = DockStyle.Fill;
            atlas.DefaultBackgroundColor = BackColor;
            webMap.DefaultBackgroundColor = BackColor;
            Controls.Add(webMap);
            Controls.Add(atlas);
            atlas.BringToFront();
            Shown += async (o,e) => {
                try {
                    if (!File.Exists(html)) throw new FileNotFoundException("Abra o aplicativo na pasta extraída junto de Atlas de Leonida.html.");
                    string profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Atlas de Leonida","WebView2");
                    environment = await CoreWebView2Environment.CreateAsync(null,profile);
                    await atlas.EnsureCoreWebView2Async(environment);
                    await atlas.CoreWebView2.AddScriptToExecuteOnDocumentCreatedAsync("if(location.protocol==='file:' && window===top)window.__LEONIDA_NATIVO__=true;");
                    atlas.CoreWebView2.WebMessageReceived += LocalMessage;
                    atlas.CoreWebView2.NewWindowRequested += (sender,evt) => {
                        evt.Handled=true;
                        Uri uri;
                        if (evt.IsUserInitiated && Uri.TryCreate(evt.Uri,UriKind.Absolute,out uri) &&
                            (uri.Scheme=="https" || (uri.IsFile && uri.LocalPath.StartsWith(Path.Combine(Path.GetDirectoryName(html),"pesquisa")+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase))))
                            Process.Start(new ProcessStartInfo(uri.AbsoluteUri){UseShellExecute=true});
                    };
                    atlas.Source = new Uri(html);
                } catch(Exception ex) { MessageBox.Show(this,ex.Message,"Leônidas",MessageBoxButtons.OK,MessageBoxIcon.Information); Close(); }
            };
            Resize += (s,e) => { if(current!=null) Place(current.bounds); };
        }
        static bool IsGtaBase(string value) {
            Uri u;
            return Uri.TryCreate(value,UriKind.Absolute,out u) && u.Scheme=="https" && u.Host=="www.gtabase.com" && u.AbsolutePath.TrimEnd('/')=="/gta-6/map";
        }
        bool Local(string source) {
            Uri u;
            return Uri.TryCreate(source,UriKind.Absolute,out u) && u.IsFile &&
                String.Equals(Path.GetFullPath(u.LocalPath),html,StringComparison.OrdinalIgnoreCase);
        }
        async Task SetupRemote() {
            await webMap.EnsureCoreWebView2Async(environment);
            var core=webMap.CoreWebView2;
            core.NavigationStarting += (s,e) => {if(e.Uri!="about:blank" && !IsGtaBase(e.Uri))e.Cancel=true;};
            core.NewWindowRequested += (s,e) => {e.Handled=true;};
            core.WebMessageReceived += (s,e) => {
                if(current!=null && IsGtaBase(e.Source) && e.WebMessageAsJson=="\"atlas-voltar\"")Tell("map-back");
            };
            await core.AddScriptToExecuteOnDocumentCreatedAsync("if(location.host==='www.gtabase.com' && top===window) addEventListener('keydown',e=>{if((window.atlasEtapa&&e.key==='Escape')||(e.altKey&&e.key==='ArrowLeft')){e.preventDefault();chrome.webview.postMessage('atlas-voltar')}},true);");
        }
        static double Clamp(double x) { return Math.Max(0, Math.Min(1, x)); }
        void Place(Viewport v) {
            if(v==null)return;
            int w=atlas.ClientSize.Width,h=atlas.ClientSize.Height;
            webMap.Bounds = Rectangle.Intersect(new Rectangle(0,0,w,h),new Rectangle((int)Math.Round(Clamp(v.x)*w),(int)Math.Round(Clamp(v.y)*h),
                Math.Max(1,(int)Math.Round(Clamp(v.w)*w)),Math.Max(1,(int)Math.Round(Clamp(v.h)*h))));
        }
        void Tell(string message) { if(!IsDisposed && atlas.CoreWebView2!=null) atlas.CoreWebView2.PostWebMessageAsString(message); }
        void HideRemote() {
            current=null; revision++; atlas.BringToFront(); webMap.Visible=false;
            if(webMap.CoreWebView2!=null)webMap.CoreWebView2.Navigate("about:blank");
            atlas.Focus();
        }
        async void LocalMessage(object sender, CoreWebView2WebMessageReceivedEventArgs evt) {
            if(!Local(evt.Source))return;
            int token=revision;
            try {
                var msg=json.Deserialize<MapRequest>(evt.WebMessageAsJson);
                if(msg==null)return;
                if(msg.action=="map-close"){HideRemote();return;}
                if(msg.action=="map-suspend"){suspended=true;atlas.BringToFront();return;}
                if(msg.action=="map-resume"){suspended=false;if(current!=null && liveReady)webMap.BringToFront();return;}
                if(msg.action=="map-resize"){if(current!=null){current.bounds=msg.bounds;Place(msg.bounds);}return;}
                if(msg.action=="map-center"){if(current!=null && webMap.CoreWebView2!=null)await Center(current);return;}
                if(msg.action!="map-open" || msg.points==null || msg.points.Length>4000 ||
                    msg.points.Any(p=>p==null || p.Length!=2 || p.Any(n=>Double.IsNaN(n)||Double.IsInfinity(n)||Math.Abs(n)>32768)))return;
                current=msg;token=++revision;suspended=false;liveReady=false;
                webMap.Visible=true;atlas.BringToFront();Place(msg.bounds);
                if(remoteSetup==null)remoteSetup=SetupRemote();
                await remoteSetup;
                if(token!=revision)return;
                string url="https://www.gtabase.com/gta-6/map/";
                if(!String.IsNullOrEmpty(msg.marker))url+="#"+Uri.EscapeDataString(msg.marker);
                webMap.CoreWebView2.Navigate(url);
                for(int attempt=0;attempt<120;attempt++) {
                    await Task.Delay(250);
                    if(token!=revision||IsDisposed)return;
                    if(!IsGtaBase(webMap.CoreWebView2.Source))continue;
                    if(await Center(msg) && token==revision) {
                        liveReady=true;if(!suspended)webMap.BringToFront();Tell("map-live");return;
                    }
                }
                if(token==revision){HideRemote();Tell("map-local");}
            } catch(Exception) {
                if(token==revision && !IsDisposed){
                    HideRemote();Tell("map-local");
                    if(remoteSetup!=null && remoteSetup.IsFaulted)remoteSetup=null;
                }
            }
        }
        async Task<bool> Center(MapRequest msg) {
            if(!IsGtaBase(webMap.CoreWebView2.Source))return false;
            string data=json.Serialize(new {marker=msg.marker,title=msg.title,kind=msg.kind,points=msg.points,labels=msg.labels});
            return await webMap.CoreWebView2.ExecuteScriptAsync("("+focusProgram+")("+data+")")=="true";
        }
    }
    static class Program {
        [STAThread] static void Main() {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new AtlasWindow());
        }
    }
}
