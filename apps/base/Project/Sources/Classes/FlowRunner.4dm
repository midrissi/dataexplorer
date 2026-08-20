property running : Boolean
property paused : Boolean
property stopRequested : Boolean
property task : Text
property subTask : Text
property progress : Integer
property currentNodeId : Text
property flowName : Text
property completed : Integer
property total : Integer
property lastError : Text

shared singleton Class constructor()
	This.running:=False
	This.paused:=False
	This.stopRequested:=False
	This.task:="idle"
	This.subTask:="none"
	This.progress:=100
	This.currentNodeId:=""
	This.flowName:=""
	This.completed:=0
	This.total:=0
	This.lastError:=""
	
	
exposed Function get status() : Object
	return {\
		running: This.running; \
		paused: This.paused; \
		task: This.task; \
		subTask: This.subTask; \
		progress: This.progress; \
		currentNodeId: This.currentNodeId; \
		flowName: This.flowName; \
		completed: This.completed; \
		total: This.total; \
		error: This.lastError\
		}
	
	
exposed Function pause()
	If (This.running)
		This.paused:=True
		This.task:="Paused"
	End if 
	
	
exposed Function resume()
	If (This.running)
		This.paused:=False
		This.task:="Running flow"
	End if 
	
	
exposed Function stop()
	This.stopRequested:=True
	This.paused:=False
	
	
Function waitIfPaused()
	While ((This.paused=True) & (This.stopRequested=False))
		DELAY PROCESS(Current process; 10)
	End while 
	
	
Function workerRun($runner : cs.FlowRunner; $flow : Object)
	$runner._executeFlow($flow)
	
	
exposed Function run($flow : Object)
	If (This.running=True)
		return {ok: False; error: "A flow is already running"}
	End if 
	
	If ($flow=Null)
		return {ok: False; error: "Missing flow document"}
	End if 
	
	This.running:=True
	This.paused:=False
	This.stopRequested:=False
	This.task:="Running flow"
	This.subTask:="starting"
	This.progress:=0
	This.currentNodeId:=""
	This.flowName:=String($flow.name)
	This.completed:=0
	This.total:=0
	This.lastError:=""
	
	CALL WORKER("flowRunner"; This.workerRun; This; $flow)
	return {ok: True; started: True}
	
	
Function _executeFlow($flow : Object)
	var $nodes : Collection
	var $edges : Collection
	var $node; $next : Object
	var $queue : Collection
	var $id : Text
	var $handle : Text
	var $vars : Object
	var $outputs : Object
	var $executable : Integer
	var $edge : Object
	var $cfg : Object
	var $ok : Boolean
	
	$nodes:=($flow.nodes#Null) ? $flow.nodes : []
	$edges:=($flow.edges#Null) ? $flow.edges : []
	$vars:=New object
	$outputs:=New object
	$executable:=0
	
	For each ($node; $nodes)
		If (($node.type#"note") & (Bool($node.data.disabled)=False))
			$executable:=$executable+1
		End if 
	End for each 
	This.total:=$executable
	
	// Find manual start
	$id:=""
	For each ($node; $nodes)
		If ($node.type="manual")
			$id:=String($node.id)
			break
		End if 
	End for each 
	
	If ($id="")
		This.lastError:="No manual start node"
		This.running:=False
		This.task:="idle"
		return 
	End if 
	
	$queue:=New collection($id)
	
	While (($queue.length>0) & (This.stopRequested=False))
		This.waitIfPaused()
		If (This.stopRequested)
			break
		End if 
		
		$id:=$queue.shift()
		$node:=Null
		For each ($next; $nodes)
			If (String($next.id)=$id)
				$node:=$next
				break
			End if 
		End for each 
		
		If ($node=Null)
			continue
		End if 
		
		If (($node.type="note") | (Bool($node.data.disabled)=True))
			For each ($edge; $edges)
				If (String($edge.source)=$id)
					If (($edge.sourceHandle=Null) | ($edge.sourceHandle="default") | ($edge.sourceHandle=""))
						$queue.push(String($edge.target))
					End if 
				End if 
			End for each 
			continue
		End if 
		
		This.currentNodeId:=String($node.id)
		This.subTask:=String($node.data.name)
		This.task:="Running flow"
		
		$cfg:=($node.data.config#Null) ? $node.data.config : New object
		$ok:=True
		$handle:="default"
		
		Case of 
			: ($node.type="manual")
				$outputs[$id]:=This._wrapOutput($node; New object("started"; True))
				
			: ($node.type="log")
				// no-op server log
				$outputs[$id]:=This._wrapOutput($node; String($cfg.message))
				
			: ($node.type="delay")
				DELAY PROCESS(Current process; Num($cfg.ms)\6)  // ticks ~1/60s; approximate
				$outputs[$id]:=This._wrapOutput($node; New object("delayedMs"; Num($cfg.ms)))
				
			: ($node.type="set")
				If ($cfg.value#Null)
					$outputs[$id]:=This._wrapOutput($node; $cfg.value)
				Else 
					$outputs[$id]:=This._wrapOutput($node; $vars)
				End if 
				
			: ($node.type="method")
				$ok:=This._runMethodNode($cfg; $outputs; $id; $node)
				
			: ($node.type="if")
				// Server: only simple true/false literals
				If (String($cfg.expression)="true") | (String($cfg.expression)="1")
					$handle:="true"
					$outputs[$id]:=This._wrapOutput($node; True; $handle)
				Else 
					$handle:="false"
					$outputs[$id]:=This._wrapOutput($node; False; $handle)
				End if 
				
			Else 
				// skip unsupported client-only nodes
				$outputs[$id]:=This._wrapOutput($node; New object("skipped"; True; "reason"; "unsupported on server"))
		End case 
		
		If ($ok=False)
			This.running:=False
			This.task:="idle"
			This.subTask:="error"
			return 
		End if 
		
		This.completed:=This.completed+1
		This.progress:=Round((This.completed/This.total)*100; 0)
		
		For each ($edge; $edges)
			If (String($edge.source)=$id)
				If ($handle="default")
					If (($edge.sourceHandle=Null) | ($edge.sourceHandle="default") | ($edge.sourceHandle="") | ($edge.sourceHandle="done") | ($edge.sourceHandle="stdout"))
						$queue.push(String($edge.target))
					End if 
				Else 
					If (String($edge.sourceHandle)=$handle)
						$queue.push(String($edge.target))
					End if 
				End if 
			End if 
		End for each 
	End while 
	
	This.running:=False
	This.paused:=False
	This.stopRequested:=False
	This.task:="idle"
	This.subTask:=(This.stopRequested) ? "cancelled" : "none"
	This.progress:=100
	This.currentNodeId:=""
	
	
Function _wrapOutput($node : Object; $value : Variant; $handle : Text) : Object
	var $result : Object
	var $outputs : Collection
	var $i : Integer
	var $name : Text
	var $vals : Collection
	var $h : Text
	
	$h:=($handle=Null) ? "" : String($handle)
	$result:=New object("output"; New collection; "input"; New collection; "inputs"; New object)
	$outputs:=New collection
	If ($node.data#Null)
		If ($node.data.outputs#Null)
			$outputs:=$node.data.outputs
		End if 
	End if 
	If ($outputs.length=0)
		$outputs:=New collection(New object("name"; "stdout"))
	End if 
	$vals:=New collection
	For ($i; 0; $outputs.length-1)
		$vals.push(Null)
	End for 
	If ($h#"") & ($h#"default")
		For ($i; 0; $outputs.length-1)
			If (String($outputs[$i].name)=$h)
				$vals[$i]:=$value
			End if 
		End for 
	Else 
		$vals[0]:=$value
	End if 
	$result.output:=$vals
	For ($i; 0; $outputs.length-1)
		$name:=String($outputs[$i].name)
		If ($name#"") & ($name#"output") & ($name#"input") & ($name#"inputs") & ($name#"error")
			$result[$name]:=$vals[$i]
		End if 
	End for 
	return $result
	
	
Function _runMethodNode($cfg : Object; $outputs : Object; $id : Text; $node : Object) : Boolean
	var $singleton : Text
	var $method : Text
	var $args : Collection
	var $result : Variant
	
	$singleton:=String($cfg.singletonName)
	$method:=String($cfg.methodName)
	$args:=($cfg.args#Null) ? $cfg.args : []
	
	If ($singleton="") | ($method="")
		This.lastError:="method node missing singleton/methodName"
		return False
	End if 
	
	Case of 
		: ($singleton="dataInitSingleton")
			Case of 
				: ($method="dropAllTables")
					cs.dataInitSingleton.me.dropAllTables()
				: ($method="genericCSVImport")
					cs.dataInitSingleton.me.genericCSVImport(String($args[0]); String($args[1]); String($args[2]))
				: ($method="generatePeople")
					cs.dataInitSingleton.me.generatePeople(Num($args[0]); String($args[1]))
				: ($method="loadOptionPhotos")
					cs.dataInitSingleton.me.loadOptionPhotos()
				: ($method="loadColorPhotos")
					cs.dataInitSingleton.me.loadColorPhotos()
				: ($method="updateAgencies")
					cs.dataInitSingleton.me.updateAgencies()
				: ($method="updateEmployeesInfos")
					cs.dataInitSingleton.me.updateEmployeesInfos()
				: ($method="createCars")
					cs.dataInitSingleton.me.createCars(Num($args[0]); Num($args[1]))
				: ($method="createBookings")
					cs.dataInitSingleton.me.createBookings(Num($args[0]))
				Else 
					This.lastError:="Unsupported dataInit method: "+$method
					return False
			End case 
			$outputs[$id]:=This._wrapOutput($node; New object("ok"; True))
			return True
		Else 
			This.lastError:="Unsupported singleton: "+$singleton
			return False
	End case 
