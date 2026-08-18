/** Drop this file into `Project/Sources/Classes/` of a 4D project (`cs.CopySession`). */
export const COPY_SESSION_4D_FILENAME = 'CopySession.4dm'

export const COPY_SESSION_4D_SOURCE = `shared singleton Class constructor()
	
	
exposed onHTTPGet Function copySession($callbackUrl : Text; $state : Text) : 4D.OutgoingMessage
	// Trusted callback URLs. Edit this list for your deployment.
	// * in http(s) patterns = any port. * in custom schemes = any path.
	var $trusted : Collection
	$trusted:=New collection("http://localhost:*"; "http://127.0.0.1:*"; "https://localhost:*"; "https://127.0.0.1:*"; "dataexplorer://*")
	
	var $args : Object
	$args:=This._copySessionResolveArgs($callbackUrl; $state)
	$callbackUrl:=String($args.callback)
	$state:=String($args.state)
	
	var $html : Text
	
	If (Length($callbackUrl)=0)
		$html:=This._copySessionHtml("Copy session"; "Open this page from Data Explorer's Sign in link so the callback URL is included."; "muted")
		return This._copySessionResponse($html)
	End if 
	
	If (Not(This._copySessionUrlTrusted($callbackUrl; $trusted)))
		$html:=This._copySessionHtml("Callback not trusted"; "This callback URL is not in the trusted list configured on the server. Nothing was sent."; "err")
		return This._copySessionResponse($html; 403)
	End if 
	
	var $sessionId; $masked : Text
	var $payload; $row : Object
	var $cookieRows : Collection
	$sessionId:=""
	If (Session#Null)
		$sessionId:=Session.id
	End if 
	$cookieRows:=This._copySessionCookieRows($sessionId)
	If (Length($sessionId)=0)
		For each ($row; $cookieRows)
			If (Length($sessionId)=0)
				$sessionId:=String($row.value)
			End if 
		End for each 
	End if 
	
	If (Length($sessionId)<=6)
		$masked:=$sessionId
	Else 
		$masked:=Substring($sessionId; 1; 3)+"***"+Substring($sessionId; Length($sessionId)-2)
	End if 
	
	$payload:=New object
	$payload.callback:=$callbackUrl
	$payload.state:=$state
	$payload.cookies:=$cookieRows
	$payload.sessionId:=$sessionId
	$payload.masked:=$masked
	$payload.deepLink:=(Position("dataexplorer:"; $callbackUrl)=1)
	
	If (Length($sessionId)=0)
		$html:=This._copySessionHtml("No session found"; "Sign in to this 4D server in the browser first, then try Sign in again from Data Explorer."; "err")
		return This._copySessionResponse($html)
	End if 
	
	$html:=This._copySessionConfirmHtml($payload)
	return This._copySessionResponse($html)
	
Function _copySessionResponse($html : Text; $status : Integer) : 4D.OutgoingMessage
	// setHeader(Content-Type) must run after setBody: setBody() resets it to text/plain for Text.
	var $response : 4D.OutgoingMessage
	$response:=4D.OutgoingMessage.new()
	$response.setBody($html)
	$response.setHeader("Content-Type"; "text/html; charset=utf-8")
	If ($status>0)
		$response.setStatus($status)
	End if 
	return $response
	
Function _httpHeader($hName : Text) : Text
	// https://developer.4d.com/docs/21/commands/web-get-http-header
	var $vlItem; $i : Integer
	ARRAY TEXT($names; 0)
	ARRAY TEXT($values; 0)
	WEB GET HTTP HEADER($names; $values)
	$vlItem:=Find in array($names; $hName)
	If ($vlItem<1)
		For ($i; 1; Size of array($names))
			If (Lowercase($names{$i})=Lowercase($hName))
				return $values{$i}
			End if 
		End for 
		return ""
	End if 
	return $values{$vlItem}
	
Function _copySessionCookieRows($sessionId : Text) : Collection
	// Name/value rows (not a 4DSID_* object): JSON Stringify keeps keys that start with a digit.
	var $rows; $parts; $all : Collection
	var $cookieHeader; $name; $value; $part; $lower; $dsName : Text
	var $eq : Integer
	var $info : Object
	var $file : 4D.File
	$rows:=New collection
	$all:=New collection
	$cookieHeader:=This._httpHeader("Cookie")
	If (Length($cookieHeader)>0)
		$parts:=Split string($cookieHeader; ";"; sk trim spaces)
		For each ($part; $parts)
			$eq:=Position("="; $part)
			If ($eq>1)
				$name:=Substring($part; 1; $eq-1)
				$value:=Substring($part; $eq+1)
				$all.push(New object("name"; $name; "value"; $value))
				$lower:=Lowercase($name)
				If (Position("4dsid"; $lower)=1) | (Position("4dwsid"; $lower)=1) | ($lower="accesskey")
					$rows.push(New object("name"; $name; "value"; $value))
				End if 
			End if 
		End for each 
	End if 
	If ($rows.length=0)
		$rows:=$all
	End if 
	If ($rows.length=0) & (Length($sessionId)>0)
		$dsName:=""
		If (ds#Null)
			$info:=ds.getInfo()
			$dsName:=String($info.name)
		End if 
		If (Length($dsName)=0)
			$file:=File(Structure file; fk platform path)
			$dsName:=$file.name
		End if 
		If (Length($dsName)=0)
			$dsName:="4D"
		End if 
		$rows.push(New object("name"; "4DSID_"+$dsName; "value"; $sessionId))
	End if 
	return $rows
	
Function _copySessionUrlDecode($text : Text) : Text
	var $out; $hex; $ch : Text
	var $i; $code; $d1; $d2 : Integer
	$out:=""
	$i:=1
	While ($i<=Length($text))
		$ch:=Substring($text; $i; 1)
		Case of 
			: ($ch="+")
				$out:=$out+" "
				$i:=$i+1
			: ($ch="%") & (($i+2)<=Length($text))
				$hex:=Uppercase(Substring($text; $i+1; 2))
				$d1:=Position(Substring($hex; 1; 1); "0123456789ABCDEF")-1
				$d2:=Position(Substring($hex; 2; 1); "0123456789ABCDEF")-1
				If ($d1>=0) & ($d2>=0)
					$code:=($d1*16)+$d2
					$out:=$out+Char($code)
					$i:=$i+3
				Else 
					$out:=$out+$ch
					$i:=$i+1
				End if 
			Else 
				$out:=$out+$ch
				$i:=$i+1
		End case 
	End while 
	return $out
	
Function _copySessionQueryValue($url : Text; $key : Text) : Text
	var $query; $pair; $name; $value : Text
	var $qPos; $eq : Integer
	var $pairs : Collection
	$qPos:=Position("?"; $url)
	If ($qPos=0)
		return ""
	End if 
	$query:=Substring($url; $qPos+1)
	$pairs:=Split string($query; "&")
	For each ($pair; $pairs)
		$eq:=Position("="; $pair)
		If ($eq>0)
			$name:=This._copySessionUrlDecode(Substring($pair; 1; $eq-1))
			$value:=This._copySessionUrlDecode(Substring($pair; $eq+1))
			If ($name=$key)
				return $value
			End if 
		End if 
	End for each 
	return ""
	
Function _copySessionParamsFromJson($raw : Text) : Object
	var $json : Text
	var $parsed : Collection
	$json:=$raw
	If (Length($json)>=2)
		If (Substring($json; 1; 1)="'") & (Substring($json; Length($json); 1)="'")
			$json:=Substring($json; 2; Length($json)-2)
		End if 
	End if 
	If (Length($json)=0)
		return {callback: ""; state: ""}
	End if 
	If (Substring($json; 1; 1)#"[")
		return {callback: ""; state: ""}
	End if 
	$parsed:=JSON Parse($json; Is collection)
	If ($parsed=Null)
		return {callback: ""; state: ""}
	End if 
	If ($parsed.length=0)
		return {callback: ""; state: ""}
	End if 
	If ($parsed.length=1)
		return {callback: String($parsed[0]); state: ""}
	End if 
	return {callback: String($parsed[0]); state: String($parsed[1])}
	
Function _copySessionResolveArgs($callbackUrl : Text; $state : Text) : Object
	var $xurl; $params : Text
	var $parsed : Object
	var $vlItem : Integer
	ARRAY TEXT($varNames; 0)
	ARRAY TEXT($varValues; 0)
	If (Length($callbackUrl)=0)
		WEB GET VARIABLES($varNames; $varValues)
		$vlItem:=Find in array($varNames; "callback")
		If ($vlItem>0)
			$callbackUrl:=$varValues{$vlItem}
		End if 
		$vlItem:=Find in array($varNames; "state")
		If ($vlItem>0)
			$state:=$varValues{$vlItem}
		End if 
	End if 
	If (Length($callbackUrl)=0)
		$xurl:=This._httpHeader("X-URL")
		$callbackUrl:=This._copySessionQueryValue($xurl; "callback")
		If (Length($state)=0)
			$state:=This._copySessionQueryValue($xurl; "state")
		End if 
		If (Length($callbackUrl)=0)
			$params:=This._copySessionQueryValue($xurl; "$params")
			If (Length($params)>0)
				$parsed:=This._copySessionParamsFromJson($params)
				$callbackUrl:=String($parsed.callback)
				If (Length($state)=0)
					$state:=String($parsed.state)
				End if 
			End if 
		End if 
	End if 
	return {callback: $callbackUrl; state: $state}
	
Function _copySessionUrlTrusted($url : Text; $patterns : Collection) : Boolean
	var $pattern; $prefix; $rest; $schemePrefix; $ch : Text
	var $i; $n : Integer
	var $okPort : Boolean
	For each ($pattern; $patterns)
		If (Position("://*"; $pattern)>0)
			$schemePrefix:=Substring($pattern; 1; Position("://"; $pattern)+2)
			If (Position($schemePrefix; $url)=1)
				return True
			End if 
		Else 
			If (Substring($pattern; Length($pattern)-1; 2)=":*")
				$prefix:=Substring($pattern; 1; Length($pattern)-2)
				If ($url=$prefix) | (Position($prefix+"/"; $url)=1) | (Position($prefix+"?"; $url)=1) | (Position($prefix+"#"; $url)=1)
					return True
				End if 
				If (Position($prefix+":"; $url)=1)
					$rest:=Substring($url; Length($prefix)+2)
					$n:=Length($rest)
					$okPort:=False
					If ($n>0)
						$ch:=Substring($rest; 1; 1)
						If ($ch>="0") & ($ch<="9")
							$okPort:=True
							For ($i; 1; $n)
								$ch:=Substring($rest; $i; 1)
								If ($ch>="0") & ($ch<="9")
								Else 
									If ($ch="/") | ($ch="?") | ($ch="#")
									Else 
										$okPort:=False
									End if 
									$i:=$n+1
								End if 
							End for 
						End if 
					End if 
					If ($okPort)
						return True
					End if 
				End if 
			End if 
		End if 
	End for each 
	return False
	
Function _copySessionHtml($title : Text; $message : Text; $tone : Text) : Text
	var $icon; $role; $css; $html : Text
	If (Length($tone)=0)
		$tone:="muted"
	End if 
	$role:="status"
	If ($tone="err")
		$role:="alert"
	End if 
	$icon:=This._copySessionSvg($tone)
	$css:=This._copySessionCss()
	$html:="<!DOCTYPE html><html lang='en'><head><meta charset='utf-8'>"
	$html:=$html+"<meta name='viewport' content='width=device-width, initial-scale=1'><title>"+$title+"</title>"+$css
	$html:=$html+"</head><body><main class='card status' role='"+$role+"'>"
	$html:=$html+"<div class='icon "+$tone+"' aria-hidden='true'>"+$icon+"</div>"
	$html:=$html+"<h1>"+$title+"</h1><p>"+$message+"</p>"
	$html:=$html+"<div class='row'><button type='button' id='close'>Close this tab</button></div>"
	$html:=$html+"</main><script>document.getElementById('close').onclick=function(){window.close();};</script></body></html>"
	return $html
	
Function _copySessionCss() : Text
	var $css : Text
	$css:="<style>"
	$css:=$css+":root{color-scheme:light dark;--bg:#f4f4f5;--fg:#18181b;--card:#fff;--muted:#71717a;--border:#e4e4e7;--field:#f4f4f5;--accent:#2563eb;--accent-fg:#fff;--accent-bg:#dbeafe;--ok:#15803d;--ok-bg:#dcfce7;--err:#b91c1c;--err-bg:#fee2e2;--warn:#a16207;--warn-bg:#fef9c3;--shadow:0 10px 40px rgba(24,24,27,.08)}"
	$css:=$css+"@media(prefers-color-scheme:dark){:root{--bg:#09090b;--fg:#fafafa;--card:#18181b;--muted:#a1a1aa;--border:#3f3f46;--field:#09090b;--accent:#3b82f6;--accent-bg:rgba(59,130,246,.14);--ok:#4ade80;--ok-bg:rgba(74,222,128,.12);--err:#f87171;--err-bg:rgba(248,113,113,.12);--warn:#facc15;--warn-bg:rgba(250,204,21,.1);--shadow:0 18px 48px rgba(0,0,0,.5)}}"
	$css:=$css+"*{box-sizing:border-box}html,body{margin:0;min-height:100%}"
	$css:=$css+"body{display:flex;align-items:center;justify-content:center;padding:24px;min-height:100dvh;"
	$css:=$css+"font:14px/1.5 system-ui,-apple-system,'Segoe UI',sans-serif;background:var(--bg);color:var(--fg)}"
	$css:=$css+".card{width:100%;max-width:26rem;background:var(--card);border:1px solid var(--border);border-radius:12px;padding:24px;box-shadow:var(--shadow);animation:cs-in .22s ease-out}"
	$css:=$css+".card.status{max-width:20rem;text-align:center;padding:28px 24px 20px}"
	$css:=$css+"@keyframes cs-in{from{opacity:0;transform:translateY(8px) scale(.98)}to{opacity:1;transform:none}}"
	$css:=$css+"@media(prefers-reduced-motion:reduce){.card{animation:none}}"
	$css:=$css+"h1{font-size:1.0625rem;font-weight:600;margin:0 0 6px;line-height:1.3;letter-spacing:-.01em}"
	$css:=$css+"p{margin:0;color:var(--muted);font-size:13px}"
	$css:=$css+".head{display:flex;gap:12px;align-items:flex-start;margin:0 0 18px}"
	$css:=$css+".head h1{margin:0 0 4px}.head p{margin:0}"
	$css:=$css+".facts{border:1px solid var(--border);border-radius:8px;overflow:hidden;background:var(--field);margin:0 0 14px}"
	$css:=$css+".fact{padding:10px 12px}.fact+.fact{border-top:1px solid var(--border)}"
	$css:=$css+".label{display:block;font-size:11px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--muted);margin:0 0 4px}"
	$css:=$css+".value{font:13px/1.45 ui-monospace,Menlo,Consolas,monospace;color:var(--fg);word-break:break-all}"
	$css:=$css+".value .path{display:block;color:var(--muted);font-size:12px;margin-top:2px}"
	$css:=$css+".trust{display:flex;align-items:flex-start;gap:8px;margin:0;padding:10px 12px;background:var(--warn-bg);color:var(--warn);border-radius:8px;font-size:13px}"
	$css:=$css+".trust svg{flex-shrink:0;width:16px;height:16px;margin-top:1px}"
	$css:=$css+".row{display:flex;justify-content:flex-end;flex-wrap:wrap;gap:8px;margin-top:16px;padding-top:16px;border-top:1px solid var(--border)}"
	$css:=$css+".card.status .row{justify-content:center;border-top:0;padding-top:18px;margin-top:4px}"
	$css:=$css+"button{min-height:36px;padding:0 14px;border-radius:8px;border:1px solid var(--border);background:transparent;color:var(--fg);font:500 13px system-ui,sans-serif;cursor:pointer}"
	$css:=$css+"button:hover{background:var(--field)}button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}"
	$css:=$css+"button.yes{background:var(--accent);color:var(--accent-fg);border-color:transparent}button.yes:hover{filter:brightness(1.08)}"
	$css:=$css+"button:disabled{opacity:.5;pointer-events:none;filter:none}"
	$css:=$css+"@media(max-width:420px){.row{flex-direction:column-reverse}.row button{width:100%}}"
	$css:=$css+".icon{display:flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:10px;background:var(--field);color:var(--muted)}"
	$css:=$css+".card.status .icon{margin:0 auto 16px}"
	$css:=$css+".head .icon{color:var(--accent);background:var(--accent-bg)}"
	$css:=$css+".icon.ok,.icon[data-t=ok]{color:var(--ok);background:var(--ok-bg)}"
	$css:=$css+".icon.err,.icon[data-t=err]{color:var(--err);background:var(--err-bg)}"
	$css:=$css+"</style>"
	return $css
	
Function _copySessionSvg($kind : Text) : Text
	var $q; $svg : Text
	$q:=Char(34)
	$svg:="<svg width="+$q+"18"+$q+" height="+$q+"18"+$q
	$svg:=$svg+" viewBox="+$q+"0 0 24 24"+$q+" fill="+$q+"none"+$q
	$svg:=$svg+" stroke="+$q+"currentColor"+$q+" stroke-width="+$q+"2"+$q
	$svg:=$svg+" stroke-linecap="+$q+"round"+$q+" stroke-linejoin="+$q+"round"+$q+">"
	Case of 
		: ($kind="ok")
			$svg:=$svg+"<path d="+$q+"M20 6 9 17l-5-5"+$q+"/>"
		: ($kind="err")
			$svg:=$svg+"<path d="+$q+"M18 6 6 18M6 6l12 12"+$q+"/>"
		: ($kind="shield")
			$svg:=$svg+"<path d="+$q+"M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"+$q+"/>"
		: ($kind="warn")
			$svg:=$svg+"<path d="+$q+"M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"+$q+"/>"
			$svg:=$svg+"<path d="+$q+"M12 9v4"+$q+"/><path d="+$q+"M12 17h.01"+$q+"/>"
		Else 
			$svg:=$svg+"<circle cx="+$q+"12"+$q+" cy="+$q+"12"+$q+" r="+$q+"10"+$q+"/>"
			$svg:=$svg+"<path d="+$q+"M12 8v4"+$q+"/><path d="+$q+"M12 16h.01"+$q+"/>"
	End case 
	return $svg+"</svg>"
	
Function _copySessionConfirmHtml($payload : Object) : Text
	var $json; $html; $js; $okSvg; $errSvg; $infoSvg; $shieldSvg; $warnSvg : Text
	$json:=JSON Stringify($payload)
	$shieldSvg:=This._copySessionSvg("shield")
	$warnSvg:=This._copySessionSvg("warn")
	$html:="<!DOCTYPE html><html lang='en'><head><meta charset='utf-8'><meta name='viewport' content='width=device-width, initial-scale=1'><title>Share this session?</title>"
	$html:=$html+This._copySessionCss()
	$html:=$html+"</head><body><main class='card' id='box' role='dialog' aria-modal='true' aria-labelledby='cs-title' aria-describedby='cs-desc'>"
	$html:=$html+"<header class='head'><div class='icon' aria-hidden='true'>"+$shieldSvg+"</div><div>"
	$html:=$html+"<h1 id='cs-title'>Share this session?</h1>"
	$html:=$html+"<p id='cs-desc'>This copies your 4D session cookies to the requesting application.</p>"
	$html:=$html+"</div></header>"
	$html:=$html+"<div class='facts'>"
	$html:=$html+"<div class='fact'><span class='label' id='sid-label'>Session ID</span><div class='value' id='sid' aria-labelledby='sid-label'></div></div>"
	$html:=$html+"<div class='fact'><span class='label' id='cb-label'>Callback</span><div class='value' id='cb' aria-labelledby='cb-label'><span id='cb-host'></span><span class='path' id='cb-path'></span></div></div>"
	$html:=$html+"</div>"
	$html:=$html+"<p class='trust' role='note'><span aria-hidden='true'>"+$warnSvg+"</span>Continue only if you trust this application.</p>"
	$html:=$html+"<div class='row'><button type='button' id='no'>Cancel</button><button type='button' class='yes' id='yes'>Yes, send session</button></div>"
	$html:=$html+"<form id='fallback' method='POST' style='display:none'><input type='hidden' name='state'><input type='hidden' name='cookies'><input type='hidden' name='sessionId'></form>"
	$html:=$html+"</main><script>window.CS="+$json+";"
	$js:="(function(){var d=window.CS;"
	$js:=$js+"function cookieMap(c){var o={},i,k;if(!c)return o;"
	$js:=$js+"if(Object.prototype.toString.call(c)==='[object Array]'){"
	$js:=$js+"for(i=0;i<c.length;i++){k=c[i]&&(c[i].name||c[i].key);"
	$js:=$js+"if(k)o[k]=String(c[i].value==null?'':c[i].value);}return o;}"
	$js:=$js+"for(k in c){if(Object.prototype.hasOwnProperty.call(c,k))o[k]=String(c[k]);}return o;}"
	$js:=$js+"function docCookies(){var o={},parts=document.cookie?document.cookie.split(';'):[],i,p,e;"
	$js:=$js+"for(i=0;i<parts.length;i++){p=parts[i];e=p.indexOf('=');"
	$js:=$js+"if(e>0)o[p.slice(0,e).trim()]=p.slice(e+1).trim();}return o;}"
	$js:=$js+"function merge(a,b){var o={},k;for(k in a)o[k]=a[k];for(k in b)o[k]=b[k];return o;}"
	$js:=$js+"d.cookies=merge(cookieMap(d.cookies),docCookies());"
	$js:=$js+"document.getElementById('sid').textContent=d.masked;"
	$js:=$js+"var host=document.getElementById('cb-host'),pathEl=document.getElementById('cb-path');"
	$js:=$js+"try{var x=new URL(d.callback);"
	$js:=$js+"if(x.protocol==='http:'||x.protocol==='https:'){host.textContent=x.host;pathEl.textContent=x.pathname+x.search;}"
	$js:=$js+"else{host.textContent=d.callback;}}catch(e){host.textContent=d.callback;}"
	$okSvg:=This._copySessionSvg("ok")
	$errSvg:=This._copySessionSvg("err")
	$infoSvg:=This._copySessionSvg("muted")
	$js:=$js+"function b64url(s){var b=btoa(unescape(encodeURIComponent(s)));"
	$js:=$js+"return b.split('+').join('-').split('/').join('_').split('=').join('');}"
	$js:=$js+"function icon(t){if(t==='ok')return '"+$okSvg+"';"
	$js:=$js+"if(t==='err')return '"+$errSvg+"';return '"+$infoSvg+"';}"
	$js:=$js+"function panel(t,title,msg){return '<div class=icon data-t='+t+'>'+icon(t)+'</div>'+"
	$js:=$js+"'<h1>'+title+'</h1><p>'+msg+'</p>'+"
	$js:=$js+"'<div class=row><button type=button id=close>Close this tab</button></div>';}"
	$js:=$js+"function show(t,title,msg){var b=document.getElementById('box');"
	$js:=$js+"b.className='card status';b.setAttribute('role',t==='err'?'alert':'status');"
	$js:=$js+"b.removeAttribute('aria-modal');b.removeAttribute('aria-labelledby');b.removeAttribute('aria-describedby');"
	$js:=$js+"b.innerHTML=panel(t,title,msg);var c=document.getElementById('close');"
	$js:=$js+"if(c){c.onclick=function(){window.close();};c.focus();}}"
	$js:=$js+"document.getElementById('no').onclick=function(){"
	$js:=$js+"show('muted','Cancelled','Nothing was sent. You can close this tab.');};"
	$js:=$js+"document.getElementById('yes').onclick=function(){"
	$js:=$js+"var yes=document.getElementById('yes');var no=document.getElementById('no');"
	$js:=$js+"yes.disabled=true;no.disabled=true;yes.textContent='Sending…';"
	$js:=$js+"var payload={state:d.state,cookies:d.cookies,sessionId:d.sessionId};"
	$js:=$js+"if(d.deepLink){var u=d.callback;u+=(u.indexOf('?')>=0?'&':'?');"
	$js:=$js+"u+='state='+encodeURIComponent(d.state)+'&cookies='+b64url(JSON.stringify(d.cookies));"
	$js:=$js+"if(d.sessionId)u+='&sessionId='+encodeURIComponent(d.sessionId);location.href=u;"
	$js:=$js+"show('ok','Opening application…','If nothing opens, return to the app that requested this session.');return;}"
	$js:=$js+"fetch(d.callback,{method:'POST',headers:{'Content-Type':'application/json'},"
	$js:=$js+"body:JSON.stringify(payload),mode:'cors',credentials:'omit'}).then(function(r){"
	$js:=$js+"if(!r.ok)throw new Error('HTTP '+r.status);"
	$js:=$js+"show('ok','Session sent','You can close this tab.');"
	$js:=$js+"}).catch(function(){var f=document.getElementById('fallback');f.action=d.callback;"
	$js:=$js+"f.state.value=d.state;f.cookies.value=JSON.stringify(d.cookies);"
	$js:=$js+"f.sessionId.value=d.sessionId||'';f.submit();});};"
	$js:=$js+"})();</script></body></html>"
	return $html+$js
	`
