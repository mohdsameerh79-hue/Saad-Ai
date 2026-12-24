package com.saadai.app

import android.content.Intent
import android.service.quicksettings.TileService

class SaadVoiceTileService : TileService() {
    override fun onClick() {
        super.onClick()
        val launch = Intent(this, MainActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            putExtra("start_voice", true)
        }
        startActivityAndCollapse(launch)
    }
}
