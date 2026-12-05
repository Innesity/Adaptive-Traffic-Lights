$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
& node node_modules/node-red/red.js --settings settings.js
