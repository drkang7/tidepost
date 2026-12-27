using System;
using System.Drawing;
using System.IO;
using System.Text;
using System.Reflection;
using System.Security.AccessControl;
using System.Security.Principal;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;

[assembly:AssemblyTitle("潮汐邮局")]
[assembly:AssemblyProduct("TIDEPOST")]
[assembly:AssemblyDescription("潮汐邮局 · 寄往十二年后")]
[assembly:AssemblyCompany("Tidepost Studio")]
[assembly:AssemblyVersion("1.1.0.0")]
[assembly:AssemblyFileVersion("1.1.0.0")]

namespace Tidepost {
  internal static class Program {
    internal static string AppDir = AppDomain.CurrentDomain.BaseDirectory;
    internal static bool Probe;
    internal static string CheckDir;
    internal static int Status=0;
    internal static void Record(string line) {
      if(Probe) File.AppendAllText(Path.Combine(CheckDir,"probe.log"),DateTime.UtcNow.ToString("O")+" "+line+Environment.NewLine,new UTF8Encoding(false));
    }
    internal static void Error(string message,Exception exception){
      Status=1;
      if(Probe){Record(message+" "+(exception==null?"":exception.ToString()));}
      else MessageBox.Show(message+"\r\n\r\n也可以直接打开同目录的《潮汐邮局.html》。","潮汐邮局",MessageBoxButtons.OK, MessageBoxIcon.Information);
    }
    [STAThread]
    public static int Main(string[] args) {
      Probe=args.Length==1&&args[0]=="--verify-local";
      if(Probe){
        CheckDir=Path.Combine(AppDir,".check");
        Directory.CreateDirectory(CheckDir);
        File.WriteAllText(Path.Combine(CheckDir,"probe.log"),"",new UTF8Encoding(false));
        Record("start");
      }
      try {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        using(var host=new Harbor()){
          if(Probe){
            var ptr=host.Handle;
            var ctx=new ApplicationContext();
            EventHandler start=null;
            start=async delegate {
              Application.Idle-=start;
              try{await host.Open();await host.Verify();}
              catch(Exception ex){Error("检查未完成。",ex);}
              finally{host.Release();ctx.ExitThread();}
            };
            Application.Idle+=start;
            Application.Run(ctx);
          }else{
            Application.Run(host);
          }
        }
      } catch(Exception ex){Error("桌面组件加载失败，请检查 Tidepost.runtime 目录和 WebView2 运行时。",ex);}
      Record("exit "+Status);
      return Status;
    }
  }

  internal sealed class Harbor:Form {
    const string Page="https://tidepost.invalid/play";
    CoreWebView2Environment env;
    CoreWebView2Controller controller;
    CoreWebView2 web;
    Rectangle savedBounds;
    FormWindowState savedState;
    bool full=false;
    bool released=false;
    bool finishing=false;
    bool initialized=false;

    internal Harbor(){
      Text="潮汐邮局  ·  TIDEPOST";
      Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
      BackColor=Color.FromArgb(12,56,67);
      AutoScaleMode=AutoScaleMode.None;
      StartPosition=FormStartPosition.CenterScreen;
      MinimumSize=new Size(625,450);
      Rectangle area=Screen.PrimaryScreen.WorkingArea;
      int width=Math.Min(Math.Max(880,area.Width*81/100),Math.Max(640,area.Width-48));
      int height=Math.Min(width*9/16,area.Height-85);
      ClientSize=new Size(width,height);
      if(Program.Probe){
        StartPosition=FormStartPosition.Manual;
        ShowInTaskbar=false;
        Location=new Point(-30000,-30000);
        ClientSize=new Size(1280,720);
      }else{
        Shown+=async delegate{
          try{await Open();}
          catch(Exception ex){
            Program.Error("无法启动邮局，请确认系统已安装 Microsoft Edge WebView2。",ex);
            finishing=true; Close();
          }
        };
      }
      Resize+=delegate{Adjust();};
      Activated+=delegate{if(controller!=null&&!Program.Probe)controller.MoveFocus(CoreWebView2MoveFocusReason.Programmatic);};
      Move+=delegate{if(controller!=null)controller.NotifyParentWindowPositionChanged();};
      FormClosing+=OnClosing;
      FormClosed+=delegate{Release();};
    }
    void Adjust(){
      if(controller==null||released)return;
      if(!Program.Probe)controller.IsVisible=WindowState!=FormWindowState.Minimized;
      if(ClientSize.Width>0&&ClientSize.Height>0)controller.Bounds=ClientRectangle;
    }
    async void OnClosing(object sender,FormClosingEventArgs e){
      if(!finishing && initialized && web!=null && !Program.Probe && e.CloseReason==CloseReason.UserClosing){
        e.Cancel=true;finishing=true;
        try {
          await Task.WhenAny(web.ExecuteScriptAsync("window.dispatchEvent(new Event('pagehide')); true"),Task.Delay(700));
        }catch{}
        if(!IsDisposed&&IsHandleCreated)BeginInvoke((Action)Close);
      }
    }
    void Fullscreen(bool value){
      if(value==full||Program.Probe||IsDisposed)return;
      full=value;
      if(value){
        Screen monitor=Screen.FromControl(this);
        savedBounds=WindowState==FormWindowState.Normal?Bounds:RestoreBounds;
        savedState=WindowState;
        WindowState=FormWindowState.Normal;
        FormBorderStyle=FormBorderStyle.None;
        Bounds=monitor.Bounds;
      }else{
        FormBorderStyle=FormBorderStyle.Sizable;
        Bounds=savedBounds;
        WindowState=savedState;
      }
      Adjust();
    }

    // An elevated file manager may unpack into an Administrators-only
    // directory. The medium-integrity WebView host cannot use that grant.
    // Do not change ACLs on players' machines. Probe the portable location
    // under the user's permissions, then fall back to a per-user directory.
    internal static bool CanHostProfile(string folder){
      try{
        Directory.CreateDirectory(folder);
        using(var identity=WindowsIdentity.GetCurrent()){
          var principal=new WindowsPrincipal(identity);
          if(principal.IsInRole(WindowsBuiltInRole.Administrator)){
            var access=Directory.GetAccessControl(folder);
            var rules=access.GetAccessRules(true,true,typeof(SecurityIdentifier));
            bool allowed=false;
            foreach(FileSystemAccessRule rule in rules){
              if((rule.PropagationFlags&PropagationFlags.InheritOnly)!=0)continue;
              var sid=(SecurityIdentifier)rule.IdentityReference;
              if(!(sid.Equals(identity.User)||
                  sid.IsWellKnown(WellKnownSidType.AuthenticatedUserSid)||
                  sid.IsWellKnown(WellKnownSidType.WorldSid)||
                  sid.IsWellKnown(WellKnownSidType.BuiltinUsersSid)))continue;
              var mask=FileSystemRights.CreateDirectories|FileSystemRights.CreateFiles;
              if(rule.AccessControlType==AccessControlType.Deny&&(rule.FileSystemRights&mask)!=0)return false;
              if(rule.AccessControlType==AccessControlType.Allow&&(rule.FileSystemRights&mask)==mask)allowed=true;
            }
            if(!allowed)return false;
          }
        }
        var test=Path.Combine(folder,".post-"+Guid.NewGuid().ToString("N"));
        using(var file=new FileStream(test,FileMode.CreateNew,FileAccess.ReadWrite,FileShare.None,512,FileOptions.DeleteOnClose)){
          file.WriteByte(0);
        }
        return true;
      }catch(UnauthorizedAccessException){return false;}
       catch(IOException){return false;}
       catch(System.Security.SecurityException){return false;}
    }
    internal async Task Open(){
      var bin=Path.Combine(Program.AppDir,"Tidepost.runtime");
      CoreWebView2Environment.SetLoaderDllFolderPath(bin);
      string profile=Program.Probe?Path.Combine(Program.CheckDir,"profile"):Path.Combine(Program.AppDir,"本机存档");
      bool portable=CanHostProfile(profile)&&CanHostProfile(Path.Combine(profile,"EBWebView"));
      if(!portable){
        profile=Program.Probe?Path.Combine(Path.GetTempPath(),"Tidepost-Probe-"+Guid.NewGuid().ToString("N")):
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Tidepost","Profile");
        if(!CanHostProfile(profile)||!CanHostProfile(Path.Combine(profile,"EBWebView")))
          throw new IOException("The WebView profile folder is not writable.");
      }
      Program.Record(portable?"profile portable":"profile per-user fallback");
      var options=new CoreWebView2EnvironmentOptions();
      // This hint applies only to the game's own WebView2 process. Leave the user's
      // browser profile, Windows graphics policy and driver settings untouched.
      options.AdditionalBrowserArguments="--force_high_performance_gpu --disable-background-networking --disable-sync --no-first-run --disable-extensions"+(Program.Probe?" --noerrdialogs --mute-audio --disable-renderer-backgrounding --disable-background-timer-throttling":"");
      env=await CoreWebView2Environment.CreateAsync(null,profile,options);
      Program.Record("runtime "+env.BrowserVersionString);
      if(IsDisposed||released)return;
      var opening=env.CreateCoreWebView2ControllerAsync(Handle);
      if(Program.Probe&&await Task.WhenAny(opening,Task.Delay(30000))!=opening)
        throw new TimeoutException("WebView did not start within the test window.");
      controller=await opening;
      if(released||IsDisposed){controller.Close();return;}
      controller.DefaultBackgroundColor=BackColor;
      controller.IsVisible=true;
      controller.Bounds=ClientRectangle;
      controller.AcceleratorKeyPressed+=(sender,e)=>{
        if(e.KeyEventKind!=CoreWebView2KeyEventKind.KeyDown||e.PhysicalKeyStatus.WasKeyDown!=0)return;
        if(e.VirtualKey==(int)Keys.F11){
          e.Handled=true;
          BeginInvoke((Action)(()=>{if(web!=null&&web.ContainsFullScreenElement)
            web.ExecuteScriptAsync("if(document.fullscreenElement)document.exitFullscreen()");else Fullscreen(!full);}));
        }
      };
      web=controller.CoreWebView2;
      web.Settings.AreDefaultContextMenusEnabled=false;
      web.Settings.IsZoomControlEnabled=false;
      web.Settings.AreDevToolsEnabled=false;
      web.Settings.IsWebMessageEnabled=false;
      web.Settings.AreHostObjectsAllowed=false;
      web.Settings.IsStatusBarEnabled=false;
      web.Settings.IsGeneralAutofillEnabled=false;
      web.Settings.IsPasswordAutosaveEnabled=false;
      web.ContainsFullScreenElementChanged+=delegate{if(web!=null)Fullscreen(web.ContainsFullScreenElement);};
      web.NewWindowRequested+=(s,e)=>e.Handled=true;
      web.NavigationStarting+=(s,e)=>{if(e.Uri!=Page)e.Cancel=true;};
      web.PermissionRequested+=(s,e)=>e.State=CoreWebView2PermissionState.Deny;
      web.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All);
      web.WebResourceRequested+=(s,e)=>{
        string url=e.Request.Uri;
        if(url==Page){
          Stream game=Assembly.GetExecutingAssembly().GetManifestResourceStream("Tidepost.Game");
          if(game==null)throw new FileNotFoundException("Tidepost.Game");
          e.Response=env.CreateWebResourceResponse(game,200,"OK","Content-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nContent-Security-Policy: default-src 'none'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src data: blob:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; worker-src blob:; base-uri 'none'; frame-src 'none'; object-src 'none'");
        }else if(!url.StartsWith("blob:",StringComparison.Ordinal)&&!url.StartsWith("data:",StringComparison.Ordinal)){
          e.Response=env.CreateWebResourceResponse(null,404,"Not Found","Content-Type: text/plain");
        }
      };
      web.DownloadStarting+=(s,e)=>{
        if(Program.Probe){e.Cancel=true;return;}
        string name=Path.GetFileName(e.ResultFilePath),ext=Path.GetExtension(name).ToLowerInvariant();
        if(ext!=".png"&&ext!=".json"&&ext!=".zip"&&ext!=".html"&&ext!=".webm"&&ext!=".tpr"){e.Cancel=true;return;}
        var d=e.GetDeferral();
        BeginInvoke((Action)(()=>{
          try{
            using(var dlg=new SaveFileDialog()){
              dlg.Title="潮汐邮局 · 另存为";
              dlg.FileName=name;
              dlg.AddExtension=true;
              dlg.DefaultExt=ext.Substring(1);
              dlg.OverwritePrompt=true;
              dlg.Filter=ext.Substring(1).ToUpperInvariant()+" 文件|*"+ext;
              if(dlg.ShowDialog(this)==DialogResult.OK && String.Equals(Path.GetExtension(dlg.FileName),ext,StringComparison.OrdinalIgnoreCase)){
                e.ResultFilePath=dlg.FileName;e.Handled=true;
              }else e.Cancel=true;
            }
          }finally{d.Complete();}
        }));
      };
      web.NavigationCompleted+=(s,e)=>{
        initialized=e.IsSuccess;
        Program.Record("navigation "+e.IsSuccess+" "+e.WebErrorStatus);
        if(!Program.Probe&&e.IsSuccess&&controller!=null)controller.MoveFocus(CoreWebView2MoveFocusReason.Programmatic);
      };
      await web.AddScriptToExecuteOnDocumentCreatedAsync("Object.defineProperty(window,'tidepostLocation',{value:'"+(portable?"portable":"profile")+"'})");
      web.Navigate(Page);
    }
    internal async Task Verify(){
      for(int i=0;i<240;i++){
        await Task.Delay(250);
        if(i%20==0)Program.Record("loading "+await web.ExecuteScriptAsync("document.readyState+' / '+document.visibilityState+' / '+document.getElementById('reason')?.textContent"));
        if(await web.ExecuteScriptAsync("document.body?.dataset.world==='ready'")=="true")break;
      }
      var result=await web.ExecuteScriptAsync("JSON.stringify([document.body?.dataset.world,document.body?.dataset.ready,document.querySelector('h1')?.innerText,document.getElementById('reason')?.textContent,document.querySelector('canvas')?.width])");
      Program.Record("ready "+result);
      // --verify-local uses an isolated browser profile. No adapter data is transmitted.
      Program.Record("graphics "+await web.ExecuteScriptAsync(@"(()=>{
        const gl=document.getElementById('sea')?.getContext('webgl2');
        if(!gl)return 'WebGL unavailable';
        const ext=gl.getExtension('WEBGL_debug_renderer_info');
        return (ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'private')+' / '+gl.getContextAttributes().powerPreference;
      })()"));
      if(!initialized||await web.ExecuteScriptAsync("document.body?.dataset.ready==='true'")!="true")
        throw new Exception("Renderer did not become ready");
      await Task.Delay(1700);
      await Preview("desktop-title.png");
      await web.ExecuteScriptAsync("document.querySelector('[data-act=play]').click();document.querySelector('[data-act=begin]')?.click()");
      await Task.Delay(1300);
      var test=await web.ExecuteScriptAsync("!!document.querySelector('#hud') && !!localStorage.getItem('tidepost.route.1')");
      Program.Record("sailing "+test);
      if(test!="true")throw new Exception("Play or storage failed");
      await Preview("desktop-helm.png");
      var storage=await web.ExecuteScriptAsync("document.querySelector('[data-act=menu]').click();document.querySelector('[data-act=collection]').click();window.tidepostLocation+' / '+document.querySelector('.storage .footnote p')?.textContent");
      Program.Record("storage "+storage);
      if(!storage.Contains("Tidepost")&&!storage.Contains("本机存档"))throw new Exception("No desktop storage hint");
      Program.Record("form visible "+Visible);
    }
    async Task Preview(string file){
      using(Stream target=File.Create(Path.Combine(Program.CheckDir,file)))await web.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,target);
    }
    public void Release(){
      if(released)return;
      released=true;
      if(controller!=null){controller.Close();controller=null;}
      web=null;env=null;
    }
  }
}
