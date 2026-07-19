fx_version 'cerulean'
game 'gta5'
lua54 'yes'

name 'nex_bossmenu'
author 'NEX.dev (donk, wreckz, 6disr)'
description 'Multi-framework boss menu (ESX / QBCore / QBX) with DB-driven access points and a React/Tailwind NUI.'
version '1.0.5'

shared_scripts {
    '@ox_lib/init.lua',
    'config.lua',
    'shared/locale.lua',
}

client_scripts {
    'bridge/client.lua',
    'client/main.lua',
    'client/nui.lua',
}

server_scripts {
    '@oxmysql/lib/MySQL.lua',
    'bridge/server.lua',
    'server/main.lua',
    'server/version_check.lua',
}

ui_page 'web/dist/index.html'

files {
    'web/dist/index.html',
    'web/dist/assets/*',
    'locales/*.json',
}

dependencies {
    'ox_lib',
    'oxmysql',
}

escrow_ignore {
    'config.lua',
    'bridge/*.lua',
}
