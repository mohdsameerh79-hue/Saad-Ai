package com.saadai.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import android.os.Build
import android.widget.Toast

class SaadInstallReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        when (intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)) {
            PackageInstaller.STATUS_PENDING_USER_ACTION -> {
                val confirmation = if (Build.VERSION.SDK_INT >= 33) {
                    intent.getParcelableExtra(Intent.EXTRA_INTENT, Intent::class.java)
                } else {
                    @Suppress("DEPRECATION")
                    intent.getParcelableExtra(Intent.EXTRA_INTENT) as? Intent
                }
                confirmation?.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                if (confirmation != null) {
                    try {
                        context.startActivity(confirmation)
                    } catch (_: Exception) {
                        Toast.makeText(context, "Saad AI update ke liye Android installer kholein.", Toast.LENGTH_LONG).show()
                    }
                }
            }
            PackageInstaller.STATUS_SUCCESS -> {
                Toast.makeText(context, "Saad AI update install ho gaya.", Toast.LENGTH_LONG).show()
            }
            else -> {
                val status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)
                val detail = intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE).orEmpty()
                val statusName = when (status) {
                    PackageInstaller.STATUS_FAILURE_ABORTED -> "ABORTED"
                    PackageInstaller.STATUS_FAILURE_BLOCKED -> "BLOCKED"
                    PackageInstaller.STATUS_FAILURE_CONFLICT -> "CONFLICT"
                    PackageInstaller.STATUS_FAILURE_INCOMPATIBLE -> "INCOMPATIBLE"
                    PackageInstaller.STATUS_FAILURE_INVALID -> "INVALID"
                    PackageInstaller.STATUS_FAILURE_STORAGE -> "STORAGE"
                    PackageInstaller.STATUS_FAILURE_TIMEOUT -> "TIMEOUT"
                    PackageInstaller.STATUS_FAILURE -> "FAILURE"
                    else -> "UNKNOWN"
                }
                val message = "Saad AI update failed [$statusName/$status]" +
                    if (detail.isBlank()) "" else ": $detail"
                Toast.makeText(context, message, Toast.LENGTH_LONG).show()
                android.util.Log.e("SaadAIInstaller", message)
            }
        }
    }

    companion object {
        const val ACTION_INSTALL_STATUS = "com.saadai.app.ACTION_INSTALL_STATUS"
    }
}
